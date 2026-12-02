from datetime import datetime, timezone
from math import asin, cos, radians, sin, sqrt
from fastapi import FastAPI
from pydantic import BaseModel, Field


app = FastAPI(title="FoodBridge NGO recommendations", version="1.0.0")


class Coordinates(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class DonationInput(Coordinates):
    quantity_kg: float = Field(gt=0)
    pickup_by: datetime


class NGOInput(Coordinates):
    id: int
    name: str
    address: str
    capacity_kg: int = Field(ge=0)


class RecommendationRequest(BaseModel):
    donation: DonationInput
    ngos: list[NGOInput]


def distance_km(origin: Coordinates, destination: Coordinates) -> float:
    latitude_delta = radians(destination.latitude - origin.latitude)
    longitude_delta = radians(destination.longitude - origin.longitude)
    origin_latitude = radians(origin.latitude)
    destination_latitude = radians(destination.latitude)
    haversine = (
        sin(latitude_delta / 2) ** 2
        + cos(origin_latitude)
        * cos(destination_latitude)
        * sin(longitude_delta / 2) ** 2
    )
    return 6371 * 2 * asin(sqrt(haversine))


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/recommendations")
def recommend(request: RecommendationRequest):
    now = datetime.now(timezone.utc)
    pickup_by = request.donation.pickup_by
    if pickup_by.tzinfo is None:
        pickup_by = pickup_by.replace(tzinfo=timezone.utc)
    minutes_available = (pickup_by - now).total_seconds() / 60
    matches = []
    for ngo in request.ngos:
        if ngo.capacity_kg < request.donation.quantity_kg:
            continue
        distance = distance_km(request.donation, ngo)
        estimated_travel_minutes = distance / 24 * 60
        if minutes_available <= 0 or estimated_travel_minutes > minutes_available:
            continue
        capacity_fit = min(
            ngo.capacity_kg / request.donation.quantity_kg, 2
        )
        proximity_score = max(0, 1 - distance / 50)
        capacity_score = min(capacity_fit / 2, 1)
        time_score = max(0, 1 - estimated_travel_minutes / minutes_available)
        score = round(
            (proximity_score * 0.6 + capacity_score * 0.25 + time_score * 0.15)
            * 100
        )
        matches.append(
            {
                **ngo.model_dump(),
                "distance_km": round(distance, 1),
                "estimated_travel_minutes": round(estimated_travel_minutes),
                "match_score": score,
            }
        )
    matches.sort(key=lambda ngo: (-ngo["match_score"], ngo["distance_km"]))
    return {"recommendations": matches}
