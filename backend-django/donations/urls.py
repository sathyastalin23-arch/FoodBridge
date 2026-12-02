from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    DonationViewSet,
    OrganizationViewSet,
    VolunteerViewSet,
    dashboard_summary,
    recommendations,
)


router = DefaultRouter()
router.register("donations", DonationViewSet)
router.register("organizations", OrganizationViewSet)
router.register("volunteers", VolunteerViewSet)

urlpatterns = [
    path("", include(router.urls)),
    path("summary/", dashboard_summary, name="dashboard-summary"),
    path("recommendations/", recommendations, name="recommendations"),
]
