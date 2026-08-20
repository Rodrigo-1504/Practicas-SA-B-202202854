from flask import Flask, jsonify

from .config import Config
from .database import db
from .routes import pagos_bp


def crear_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    db.init_app(app)
    app.register_blueprint(pagos_bp)

    with app.app_context():
        db.create_all()

    @app.route("/health")
    def health():
        return jsonify(status="ok", service="pagos-service")

    return app
