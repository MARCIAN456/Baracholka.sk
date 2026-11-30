import random
from typing import Protocol

# Orientačné tarify dopravy (EUR) podľa hmotnostnej kategórie položky
SHIPPING_PRICES = {
    "under_1kg": 2.90,
    "1_to_5kg": 3.90,
    "5_to_15kg": 5.90,
    "15_to_30kg": 8.90,
}
DEFAULT_WEIGHT_CATEGORY = "1_to_5kg"


class PacketaClient(Protocol):
    def validate_pickup_point(self, point_id: str) -> bool: ...

    def get_shipping_price(self, weight_category: str) -> float: ...

    def create_packet(self, *, name: str, email: str, phone: str,
                      point_id: str, value: float, weight: float) -> str: ...


class MockPacketaClient:
    """Simulácia Packeta API.

    Packeta neposkytuje testové prostredie a prístup k API vyžaduje podpísanú
    zmluvu. Rozhranie zodpovedá reálnym operáciám (výber výdajného miesta,
    cenník, createPacket), takže v produkcii stačí nahradiť túto triedu
    klientom nad httpx a upraviť get_packeta_client().
    """

    def validate_pickup_point(self, point_id: str) -> bool:
        return point_id.isdigit() and 1 <= len(point_id) <= 10

    def get_shipping_price(self, weight_category: str) -> float:
        return SHIPPING_PRICES.get(weight_category, SHIPPING_PRICES[DEFAULT_WEIGHT_CATEGORY])

    def create_packet(self, *, name: str, email: str, phone: str,
                      point_id: str, value: float, weight: float) -> str:
        return f"Z{random.randint(100000000, 999999999)}"


def get_packeta_client() -> PacketaClient:
    return MockPacketaClient()
