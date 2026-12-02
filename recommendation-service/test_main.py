import unittest
from datetime import datetime, timedelta, timezone

from main import NGOInput, RecommendationRequest, DonationInput, recommend


class RecommendationTests(unittest.TestCase):
    def test_orders_feasible_ngos_by_match_score_and_distance(self):
        request = RecommendationRequest(
            donation=DonationInput(
                latitude=30.2672,
                longitude=-97.7431,
                quantity_kg=10,
                pickup_by=datetime.now(timezone.utc) + timedelta(hours=4),
            ),
            ngos=[
                NGOInput(id=1, name="Nearby", address="Austin", latitude=30.27, longitude=-97.74, capacity_kg=20),
                NGOInput(id=2, name="Further", address="Austin", latitude=30.31, longitude=-97.70, capacity_kg=30),
                NGOInput(id=3, name="Too small", address="Austin", latitude=30.268, longitude=-97.742, capacity_kg=5),
            ],
        )

        result = recommend(request)["recommendations"]

        self.assertEqual([item["name"] for item in result], ["Nearby", "Further"])
        self.assertGreaterEqual(result[0]["match_score"], result[1]["match_score"])
        self.assertGreater(result[0]["distance_km"], 0)

    def test_excludes_ngo_when_collection_deadline_has_passed(self):
        request = RecommendationRequest(
            donation=DonationInput(
                latitude=30.2672,
                longitude=-97.7431,
                quantity_kg=10,
                pickup_by=datetime.now(timezone.utc) - timedelta(minutes=1),
            ),
            ngos=[
                NGOInput(id=1, name="Nearby", address="Austin", latitude=30.27, longitude=-97.74, capacity_kg=20),
            ],
        )

        self.assertEqual(recommend(request)["recommendations"], [])


if __name__ == "__main__":
    unittest.main()
