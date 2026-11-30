import re

import pytest

from app.service.packeta_service import MockPacketaClient


@pytest.fixture
def packeta():
    return MockPacketaClient()


@pytest.mark.parametrize("category, price", [
    ("under_1kg", 2.90),
    ("1_to_5kg", 3.90),
    ("5_to_15kg", 5.90),
    ("15_to_30kg", 8.90),
    ("unknown", 3.90),
])
def test_shipping_price_by_weight(packeta, category, price):
    assert packeta.get_shipping_price(category) == price


@pytest.mark.parametrize("point_id, valid", [
    ("1234", True),
    ("9999999999", True),
    ("", False),
    ("abc", False),
    ("12 34", False),
    ("12345678901", False),
])
def test_validate_pickup_point(packeta, point_id, valid):
    assert packeta.validate_pickup_point(point_id) is valid


def test_create_packet_returns_tracking_number(packeta):
    tracking = packeta.create_packet(name="A", email="a@b.sk", phone="+421900000000",
                                     point_id="1234", value=10.0, weight=1.0)

    assert re.fullmatch(r"Z\d{9}", tracking)
