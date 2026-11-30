import uuid
from datetime import date
from html import escape

from sqladmin import ModelView, action
from starlette.concurrency import run_in_threadpool
from starlette.requests import Request
from starlette.responses import HTMLResponse, RedirectResponse

from app.models.delivery import Delivery
from app.models.item import Item, ItemStatus
from app.models.payments import Payment, Payout, PayoutStatus
from app.models.user import User
from app.service import delivery_service


def _selected_pks(request: Request) -> list[uuid.UUID]:
    pks = []
    for raw in request.query_params.get("pks", "").split(","):
        try:
            pks.append(uuid.UUID(raw.strip()))
        except ValueError:
            continue
    return pks


def _back_to_list(request: Request, view: ModelView, errors: list[str]):
    list_url = str(request.url_for("admin:list", identity=view.identity))
    if errors:
        items = "".join(f"<li>{escape(e)}</li>" for e in errors)
        return HTMLResponse(
            f"<h3>Niektoré záznamy sa nepodarilo zmeniť</h3><ul>{items}</ul>"
            f'<a href="{escape(list_url)}">Späť na zoznam</a>',
            status_code=400,
        )
    return RedirectResponse(list_url, status_code=302)


async def _apply(request: Request, view: ModelView, model, change) -> RedirectResponse | HTMLResponse:
    """Zavolá change(db, obj) pre každý vybraný záznam; change vracia chybovú správu alebo None."""
    pks = _selected_pks(request)

    def run() -> list[str]:
        errors = []
        with view.session_maker() as db:
            for obj in db.query(model).filter(model.id.in_(pks)).all():
                error = change(db, obj)
                if error:
                    errors.append(f"{obj.id}: {error}")
            db.commit()
        return errors

    errors = await run_in_threadpool(run)
    return _back_to_list(request, view, errors)


class UserAdmin(ModelView, model=User):
    name = "Používateľ"
    name_plural = "Používatelia"
    icon = "fa-solid fa-user"

    column_list = [User.email, User.username, User.role, User.city, User.iban, User.createdAt]
    column_searchable_list = [User.email, User.username]
    column_sortable_list = [User.email, User.createdAt, User.role]
    column_details_exclude_list = [User.password]
    form_columns = [User.username, User.phone, User.city, User.country, User.role, User.iban]

    can_create = False
    can_delete = False


class ItemAdmin(ModelView, model=Item):
    name = "Inzerát"
    name_plural = "Inzeráty"
    icon = "fa-solid fa-tag"

    column_list = [Item.title, Item.price, Item.category, Item.status, Item.is_sold, Item.owner, Item.createdAt]
    column_searchable_list = [Item.title]
    column_sortable_list = [Item.createdAt, Item.price, Item.status]
    column_default_sort = [(Item.createdAt, True)]
    column_formatters = {Item.owner: lambda m, a: m.owner.email if m.owner else ""}
    form_columns = [Item.title, Item.description, Item.price, Item.category]

    can_create = False
    can_delete = False

    @action(name="accept", label="Schváliť", confirmation_message="Schváliť vybrané inzeráty?")
    async def accept(self, request: Request):
        def change(db, item):
            item.status = ItemStatus.ACCEPTED.value
        return await _apply(request, self, Item, change)

    @action(name="reject", label="Zamietnuť", confirmation_message="Zamietnuť vybrané inzeráty?")
    async def reject(self, request: Request):
        def change(db, item):
            item.status = ItemStatus.REJECTED.value
        return await _apply(request, self, Item, change)


class PaymentAdmin(ModelView, model=Payment):
    name = "Platba"
    name_plural = "Platby"
    icon = "fa-solid fa-credit-card"

    column_list = [Payment.item, Payment.buyer, Payment.amount, Payment.status, Payment.stripe_session_id, Payment.createdAt]
    column_sortable_list = [Payment.createdAt, Payment.status]
    column_default_sort = [(Payment.createdAt, True)]
    column_formatters = {
        Payment.item: lambda m, a: m.item.title if m.item else "",
        Payment.buyer: lambda m, a: m.buyer.email if m.buyer else "",
    }

    # Platby mení iba Stripe webhook – v admin paneli sú len na čítanie
    can_create = False
    can_edit = False
    can_delete = False


class PayoutAdmin(ModelView, model=Payout):
    name = "Výplata"
    name_plural = "Výplaty"
    icon = "fa-solid fa-money-bill-transfer"

    column_list = [Payout.seller, Payout.amount, Payout.iban, Payout.status, Payout.createdAt, Payout.paidAt]
    column_sortable_list = [Payout.createdAt, Payout.status]
    column_default_sort = [(Payout.createdAt, True)]
    column_formatters = {Payout.seller: lambda m, a: m.seller.email if m.seller else ""}

    can_create = False
    can_edit = False
    can_delete = False

    @action(name="mark-paid", label="Označiť ako vyplatené",
            confirmation_message="Potvrdzujete, že ste peniaze predajcovi poslali na jeho IBAN?")
    async def mark_paid(self, request: Request):
        def change(db, payout):
            if payout.status != PayoutStatus.PENDING.value:
                return f"výplata je v stave '{payout.status}'"
            payout.status = PayoutStatus.PAID.value
            payout.paidAt = date.today()
        return await _apply(request, self, Payout, change)

    @action(name="reject", label="Zamietnuť", confirmation_message="Zamietnuť vybrané výplaty?")
    async def reject(self, request: Request):
        def change(db, payout):
            if payout.status != PayoutStatus.PENDING.value:
                return f"výplata je v stave '{payout.status}'"
            payout.status = PayoutStatus.REJECTED.value
        return await _apply(request, self, Payout, change)


def _delivery_change(service_fn):
    def change(db, delivery):
        try:
            service_fn(db, delivery)
        except delivery_service.DeliveryError as e:
            db.rollback()
            return str(e)
    return change


class DeliveryAdmin(ModelView, model=Delivery):
    """Ručná správa doručení – nahrádza Packeta webhook, kým Packeta nie je napojená."""

    name = "Doručenie"
    name_plural = "Doručenia"
    icon = "fa-solid fa-truck"

    column_list = [Delivery.tracking_number, Delivery.status, Delivery.item, Delivery.buyer,
                   Delivery.addressId, Delivery.value, Delivery.shipping_price, Delivery.createdAt]
    column_searchable_list = [Delivery.tracking_number]
    column_sortable_list = [Delivery.createdAt, Delivery.status]
    column_default_sort = [(Delivery.createdAt, True)]
    column_formatters = {
        Delivery.item: lambda m, a: m.item.title if m.item else "",
        Delivery.buyer: lambda m, a: m.buyer.email if m.buyer else "",
    }

    can_create = False
    can_edit = False
    can_delete = False

    @action(name="in-transit", label="V preprave")
    async def in_transit(self, request: Request):
        return await _apply(request, self, Delivery, _delivery_change(delivery_service.set_in_transit))

    @action(name="ready-for-pickup", label="Pripravené na výdaj")
    async def ready_for_pickup(self, request: Request):
        return await _apply(request, self, Delivery, _delivery_change(delivery_service.set_ready_for_pickup))

    @action(name="delivered", label="Doručené",
            confirmation_message="Označiť ako doručené? Platba sa dokončí a predajcovi sa vytvorí výplata.")
    async def delivered(self, request: Request):
        return await _apply(request, self, Delivery, _delivery_change(delivery_service.mark_delivered))

    @action(name="returned", label="Vrátené",
            confirmation_message="Označiť ako vrátené? Kupujúcemu sa cez Stripe vrátia peniaze.")
    async def returned(self, request: Request):
        return await _apply(request, self, Delivery, _delivery_change(delivery_service.mark_returned))


ALL_VIEWS = [UserAdmin, ItemAdmin, PaymentAdmin, PayoutAdmin, DeliveryAdmin]
