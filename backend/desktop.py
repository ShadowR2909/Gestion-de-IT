import os
import socket
import sys
import threading
import time
from pathlib import Path
import django
import webview
from django.core.management import call_command
from waitress import serve


def esperar_servidor(host='127.0.0.1', port=8000, timeout=15):
    inicio = time.time()
    while time.time() - inicio < timeout:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            if sock.connect_ex((host, port)) == 0:
                return True
        time.sleep(0.2)
    return False


def iniciar_servidor(application):
    serve(application, host='127.0.0.1', port=8000, threads=4)


def main():
    if getattr(sys, 'frozen', False):
        app_dir = Path(sys.executable).resolve().parent
    else:
        app_dir = Path(__file__).resolve().parent

    os.chdir(app_dir)
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    django.setup()

    # Crea o actualiza db.sqlite3 (incluyendo la tabla de tokens de sesión)
    call_command('migrate', interactive=False)

    # Crea el usuario administrador por defecto si no existe ninguno
    from django.contrib.auth import get_user_model
    User = get_user_model()
    if not User.objects.exists():
        User.objects.create_superuser(
            username='admin',
            email='admin@licssoluciones.local',
            password='admin123',
            first_name='Rosario',
        )

    from config.wsgi import application

    hilo_servidor = threading.Thread(
        target=iniciar_servidor,
        args=(application,),
        daemon=True,
    )
    hilo_servidor.start()
    esperar_servidor()

    webview.create_window(
        title='Lics Soluciones - Gestión de Taller',
        url='http://127.0.0.1:8000',
        width=1280,
        height=800,
        min_size=(1024, 680),
    )
    webview.start()


if __name__ == '__main__':
    main()