from django.contrib import admin
from django.http import HttpResponse
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from gestion.auth_views import login_view, logout_view, me_view


def spa_index(request):
    frontend_dir = getattr(settings, 'FRONTEND_DIST', None)
    if frontend_dir:
        index_file = frontend_dir / 'index.html'
        if index_file.exists():
            return HttpResponse(
                index_file.read_text(encoding='utf-8'),
                content_type='text/html',
            )
    return HttpResponse(
        f"<h2>Falta compilar el frontend</h2>"
        f"<p>No se encontró <code>index.html</code> en: {frontend_dir}</p>"
        f"<p>Ejecuta <b>npm run build</b> dentro de la carpeta <code>frontend</code>.</p>",
        status=500,
    )


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/login/', login_view, name='api_login'),
    path('api/auth/logout/', logout_view, name='api_logout'),
    path('api/auth/me/', me_view, name='api_me'),
    path('api/', include('gestion.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

urlpatterns += [
    re_path(r'^(?!api/|admin/|assets/|media/).*$', spa_index),
]