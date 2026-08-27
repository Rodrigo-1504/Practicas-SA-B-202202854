import os

from ariadne import make_executable_schema, load_schema_from_path
from ariadne.explorer import ExplorerGraphiQL
from flask import Flask, request, jsonify
from flask_cors import CORS

from app.config.settings import Config
from app.extensions import db
from app.graphql.context import build_context
from app.graphql.resolvers import resolvers

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "graphql", "schema.graphql")


def create_app():
    app = Flask(__name__)
    CORS(app)

    app.config["SQLALCHEMY_DATABASE_URI"] = Config.DATABASE_URL
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    db.init_app(app)

    type_defs = load_schema_from_path(SCHEMA_PATH)
    schema = make_executable_schema(type_defs, *resolvers)
    explorer_html = ExplorerGraphiQL().html(None)

    @app.get("/health")
    def health():
        return jsonify({"status": "ok", "service": "reservas-service"})

    @app.route("/graphql", methods=["GET"])
    def graphql_playground():
        return explorer_html, 200

    @app.route("/graphql", methods=["POST"])
    def graphql_server():
        from ariadne import graphql_sync

        data = request.get_json()
        success, result = graphql_sync(
            schema,
            data,
            context_value=build_context(request),
            debug=app.debug,
        )
        status_code = 200 if success else 400
        return jsonify(result), status_code

    with app.app_context():
        from app.models.hotel import Hotel, Habitacion  # noqa: F401
        from app.models.reserva import Reserva  # noqa: F401

        db.create_all()

    return app
