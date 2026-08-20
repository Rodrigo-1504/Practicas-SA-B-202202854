from ariadne import make_executable_schema
from ariadne.explorer import ExplorerGraphiQL
from ariadne.wsgi import GraphQL
from flask import Flask, jsonify

from .config import Config
from .database import db
from .schema import type_defs
from .resolvers import resolvers


def crear_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    db.init_app(app)

    with app.app_context():
        db.create_all()  # Crea las tablas si no existen (suficiente para esta práctica)

    schema = make_executable_schema(type_defs, *resolvers)

    def contexto_desde_request(request):
        # El API Gateway ya validó la sesión y reenvía estos headers.
        return {
            "user_id": request.headers.get("X-User-Id"),
            "role": request.headers.get("X-User-Role"),
        }

    graphql_app = GraphQL(schema, explorer=ExplorerGraphiQL(), context_value=contexto_desde_request)

    app.wsgi_app = _MontarGraphQL(app.wsgi_app, graphql_app)

    @app.route("/health")
    def health():
        return jsonify(status="ok", service="reservas-service")

    return app


class _MontarGraphQL:
    """Enruta manualmente /graphql hacia la app WSGI de Ariadne."""

    def __init__(self, flask_app, graphql_app):
        self.flask_app = flask_app
        self.graphql_app = graphql_app

    def __call__(self, environ, start_response):
        if environ.get("PATH_INFO", "").startswith("/graphql"):
            return self.graphql_app(environ, start_response)
        return self.flask_app(environ, start_response)
