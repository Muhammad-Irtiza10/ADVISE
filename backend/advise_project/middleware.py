from django.conf import settings
from django.http import HttpResponseForbidden, JsonResponse


class TeaserHardlockMiddleware:
    """
    Restrict backend APIs while teaser mode is active.

    This keeps the production backend fully deployed but only exposes
    teaser-safe endpoints to public users until launch day.
    """

    ALLOWED_PREFIXES = (
        "/admin",
        "/admin/",
        "/static/",
        "/media/",
        "/api/schema/",
        "/api/schema/swagger-ui/",
        "/api/schedule/terms/",
        "/api/schedule/courses/",
        "/api/schedule/public/watchlist/add/",
    )

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if not getattr(settings, "TEASER_HARDLOCK_ENABLED", False):
            return self.get_response(request)

        path = request.path
        if any(path.startswith(prefix) for prefix in self.ALLOWED_PREFIXES):
            return self.get_response(request)

        if path.startswith("/api/"):
            return JsonResponse(
                {
                    "detail": "Teaser mode is active. Full app APIs are temporarily locked.",
                    "code": "teaser_hardlock_enabled",
                },
                status=403,
            )

        return HttpResponseForbidden("Teaser mode is active. Full app access is temporarily locked.")
