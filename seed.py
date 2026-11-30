"""Naplnenie databázy ukážkovými dátami pre API aj admin panel.

Spustenie:  docker compose exec api python seed.py

Vytvorí (iba ak ešte neexistujú):
  - účty admin / predajca / kupujúci (heslá nižšie),
  - 25 schválených inzerátov predajcu,
  - inzeráty čakajúce na schválenie,
  - objednávky v rôznych stavoch doručenia a platby, vrátane výplat na schválenie.
"""
import uuid
from datetime import date, timedelta

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.user import User
from app.models.item import Item, ItemCategory, ItemStatus
from app.models.image import ItemImage  # noqa: F401  (registrácia modelu)
from app.models.delivery import Delivery, DeliveryStatus
from app.models.payments import Payment, Payout, OrderStatus, PayoutStatus
from app.service.packeta_service import get_packeta_client

DEMO_PASSWORD = "password123"
ADMIN = {"email": "admin@baracholka.sk", "username": "Admin", "role": "ADMIN"}
SELLER = {"email": "predajca@baracholka.sk", "username": "Peter Predajca", "role": "USER",
          "iban": "SK8975000000000012345671", "phone": "+421911111111"}
BUYER = {"email": "kupujuci@baracholka.sk", "username": "Jana Kupujuca", "role": "USER",
         "phone": "+421922222222"}

SAMPLE_ITEMS = [
    ("Trek Marlin 5 mountain bike", "Good condition, disc brakes, 29-inch wheels", 420.0, ItemCategory.SPORT.value),
    ("iPhone 13 128GB Midnight", "Battery 88%, no scratches, full set included", 390.0, ItemCategory.ELECTRONICS.value),
    ("Lenovo ThinkPad T14 laptop", "Intel i5, 16GB RAM, 512GB SSD, great for studying", 480.0, ItemCategory.ELECTRONICS.value),
    ("IKEA grey sofa bed", "Pickup only, good condition, clean and no smells", 130.0, ItemCategory.HOME.value),
    ("PlayStation 5 + 2 controllers", "Disc edition, runs quietly, all cables included", 440.0, ItemCategory.ELECTRONICS.value),
    ("Dell 27-inch IPS monitor", "Full HD, 75Hz, no dead pixels, original stand", 110.0, ItemCategory.ELECTRONICS.value),
    ("Yamaha F310 acoustic guitar", "New D'Addario strings, carrying case included", 95.0, ItemCategory.OTHER.value),
    ("The North Face winter jacket", "Size M, very warm, original, worn two seasons", 85.0, ItemCategory.FASHION.value),
    ("DeLonghi Magnifica espresso", "Bean-to-cup machine, fully serviced and descaled", 210.0, ItemCategory.HOME.value),
    ("Ergonomic office chair", "Adjustable lumbar support and armrests, black mesh", 75.0, ItemCategory.HOME.value),
    ("Sony WH-1000XM4 headphones", "Excellent noise cancelling, battery lasts 30 hours", 180.0, ItemCategory.ELECTRONICS.value),
    ("Xiaomi Pro 2 electric scooter", "400 km mileage, range up to 45 km, new tyres", 260.0, ItemCategory.SPORT.value),
    ("Apple Watch SE 44mm", "Space Gray, sport band, battery health 92%", 150.0, ItemCategory.ELECTRONICS.value),
    ("iPad 9th Gen 64GB Space Gray", "Kept in a case since day one, supports Apple Pencil", 230.0, ItemCategory.ELECTRONICS.value),
    ("Samsung microwave oven", "23 litres, ceramic enamel interior, like new", 60.0, ItemCategory.HOME.value),
    ("Roborock S5 Max robot vacuum", "Wet and dry cleaning, controlled from the app", 170.0, ItemCategory.HOME.value),
    ("Wooden writing desk", "Size 120x60 cm, perfect condition, solid wood", 50.0, ItemCategory.HOME.value),
    ("Keychron K2 keyboard", "Mechanical, Brown switches, wireless Bluetooth", 70.0, ItemCategory.ELECTRONICS.value),
    ("Osprey 40L travel backpack", "Fits as cabin luggage, very comfortable to carry", 90.0, ItemCategory.SPORT.value),
    ("LG 43-inch 4K Smart TV", "WebOS, Magic Remote included, wall mount included", 220.0, ItemCategory.ELECTRONICS.value),
    ("Adjustable dumbbells 2x10 kg", "Metal plates with secure locks, barely used", 40.0, ItemCategory.SPORT.value),
    ("Canon EOS 2000D camera", "18-55mm lens, bag and 64GB memory card included", 290.0, ItemCategory.ELECTRONICS.value),
    ("Bosch Serie 4 washing machine", "6 kg load, 1200 rpm, quiet and fully working", 190.0, ItemCategory.HOME.value),
    ("Wall mirror with frame", "Height 150 cm, width 50 cm, wooden frame", 30.0, ItemCategory.HOME.value),
    ("Quechua 3-person tent", "Waterproof, quick setup, condition like new", 65.0, ItemCategory.SPORT.value),
]

# Inzeráty čakajúce na schválenie administrátorom (Inzeráty -> Schváliť / Zamietnuť)
PENDING_ITEMS = [
    ("Nintendo Switch OLED", "Bought last year, two games included", 250.0, ItemCategory.ELECTRONICS.value),
    ("Vintage leather armchair", "Brown leather, small scratch on the left side", 120.0, ItemCategory.HOME.value),
    ("Adidas Ultraboost size 42", "Worn a few times, original box", 70.0, ItemCategory.FASHION.value),
]

# Objednávky: (názov, cena, kategória, hmotnosť, stav doručenia, stav platby, stav výplaty)
ORDERS = [
    ("Garmin Forerunner 255", 180.0, ItemCategory.SPORT.value, "under_1kg",
     DeliveryStatus.DRAFT, None, None),
    ("Kindle Paperwhite 11", 95.0, ItemCategory.ELECTRONICS.value, "under_1kg",
     DeliveryStatus.DRAFT, OrderStatus.PENDING, None),
    ("JBL Charge 5 speaker", 110.0, ItemCategory.ELECTRONICS.value, "under_1kg",
     DeliveryStatus.PENDING, OrderStatus.PAID, None),
    ("Philips Airfryer XL", 85.0, ItemCategory.HOME.value, "1_to_5kg",
     DeliveryStatus.PENDING, OrderStatus.PAID, None),
    ("Logitech MX Master 3S", 75.0, ItemCategory.ELECTRONICS.value, "under_1kg",
     DeliveryStatus.IN_TRANSIT, OrderStatus.PAID, None),
    ("Thule bike rack", 140.0, ItemCategory.SPORT.value, "5_to_15kg",
     DeliveryStatus.READY_FOR_PICKUP, OrderStatus.PAID, None),
    ("Nespresso Vertuo Next", 90.0, ItemCategory.HOME.value, "1_to_5kg",
     DeliveryStatus.DELIVERED, OrderStatus.COMPLETED, PayoutStatus.PENDING),
    ("Samsung Galaxy Tab S7", 320.0, ItemCategory.ELECTRONICS.value, "under_1kg",
     DeliveryStatus.DELIVERED, OrderStatus.COMPLETED, PayoutStatus.PENDING),
    ("Hugo Boss wool coat", 160.0, ItemCategory.FASHION.value, "1_to_5kg",
     DeliveryStatus.DELIVERED, OrderStatus.COMPLETED, PayoutStatus.PAID),
    ("Weber Q1200 grill", 150.0, ItemCategory.HOME.value, "5_to_15kg",
     DeliveryStatus.RETURNED, OrderStatus.REFUNDED, None),
]

WEIGHT_KG = {"under_1kg": 1.0, "1_to_5kg": 5.0, "5_to_15kg": 15.0, "15_to_30kg": 30.0}
PICKUP_POINTS = ["1234", "5678", "9012", "3456"]


def get_or_create_user(db, data: dict) -> tuple[User, bool]:
    user = db.query(User).filter(User.email == data["email"]).first()
    if user:
        return user, False
    user = User(
        username=data["username"],
        email=data["email"],
        password=hash_password(DEMO_PASSWORD),
        role=data["role"],
        phone=data.get("phone"),
        iban=data.get("iban"),
    )
    db.add(user)
    db.flush()
    return user, True


def make_item(seller: User, title, desc, price, category, status, weight="1_to_5kg", is_sold=False) -> Item:
    return Item(
        id=uuid.uuid4(),
        title=title,
        description=desc,
        price=price,
        category=category,
        weight=weight,
        is_sold=is_sold,
        status=status.value,
        createdAt=date.today(),
        user_id=seller.id,
    )


def create_order(db, seller: User, buyer: User, index: int, order) -> None:
    title, price, category, weight, delivery_status, payment_status, payout_status = order
    packeta = get_packeta_client()
    is_sold = payment_status in (OrderStatus.PAID, OrderStatus.COMPLETED)
    created = date.today() - timedelta(days=len(ORDERS) - index)

    item = make_item(seller, title, "Demo order item", price, category, ItemStatus.ACCEPTED, weight, is_sold)
    item.createdAt = created
    db.add(item)
    db.flush()

    delivery = Delivery(
        username=buyer.username,
        email=buyer.email,
        phone=buyer.phone or "+421900000000",
        addressId=PICKUP_POINTS[index % len(PICKUP_POINTS)],
        weight=WEIGHT_KG[weight],
        value=price,
        shipping_price=packeta.get_shipping_price(weight),
        status=delivery_status.value,
        item_id=item.id,
        buyer_id=buyer.id,
        createdAt=created,
    )
    if delivery_status != DeliveryStatus.DRAFT:
        delivery.tracking_number = packeta.create_packet(
            name=delivery.username, email=delivery.email, phone=delivery.phone,
            point_id=delivery.addressId, value=price, weight=delivery.weight,
        )
    db.add(delivery)
    db.flush()

    if payment_status is None:
        return

    payment = Payment(
        item_id=item.id,
        buyer_id=buyer.id,
        amount=price,
        stripe_session_id=f"cs_seed_{uuid.uuid4().hex[:16]}",
        status=payment_status.value,
        delivery_id=delivery.id,
        createdAt=created,
    )
    db.add(payment)
    db.flush()

    if payout_status is not None:
        db.add(Payout(
            payment_id=payment.id,
            seller_id=seller.id,
            amount=price,
            iban=seller.iban,
            status=payout_status.value,
            paidAt=date.today() if payout_status == PayoutStatus.PAID else None,
            createdAt=created,
        ))


def seed_database():
    db = SessionLocal()
    try:
        get_or_create_user(db, ADMIN)
        seller, _ = get_or_create_user(db, SELLER)
        buyer, _ = get_or_create_user(db, BUYER)
        db.commit()

        if db.query(Item).filter(Item.user_id == seller.id).count() > 0:
            print("Demo data already exist, nothing to do.")
            return

        db.add_all(make_item(seller, *row, ItemStatus.ACCEPTED) for row in SAMPLE_ITEMS)
        db.add_all(make_item(seller, *row, ItemStatus.PENDING) for row in PENDING_ITEMS)

        for index, order in enumerate(ORDERS):
            create_order(db, seller, buyer, index, order)

        db.commit()

        print(f"Added {len(SAMPLE_ITEMS)} accepted items, {len(PENDING_ITEMS)} items waiting for approval "
              f"and {len(ORDERS)} orders.")
        print("Demo accounts (password for all: %s):" % DEMO_PASSWORD)
        for account in (ADMIN, SELLER, BUYER):
            print(f"  {account['role']:5}  {account['email']}")
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
