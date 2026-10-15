from app.main import create_app
from app.config.settings import Config
from app.otel_setup import setup_otel

app = create_app()
setup_otel(app, "reservations")

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=Config.PORT)
