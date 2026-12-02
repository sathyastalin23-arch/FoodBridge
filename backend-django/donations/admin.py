from django.contrib import admin

from .models import Donation, DonationEvent, Organization, Volunteer


admin.site.register(Organization)
admin.site.register(Volunteer)
admin.site.register(Donation)
admin.site.register(DonationEvent)
