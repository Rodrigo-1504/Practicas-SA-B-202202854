from app import crear_app
from app.config import Config

app = crear_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=Config.PORT)
