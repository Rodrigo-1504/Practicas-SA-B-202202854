type_defs = """
    type Hotel {
        id: ID!
        nombre: String!
        ciudad: String!
        direccion: String
    }

    type Habitacion {
        id: ID!
        hotelId: ID!
        tipo: String!
        precioPorNoche: Float!
        capacidad: Int!
    }

    type Reserva {
        id: ID!
        userId: ID!
        habitacionId: ID!
        fechaInicio: String!
        fechaFin: String!
        estado: String!
        pagoId: ID
    }

    input CrearReservaInput {
        userId: ID!
        habitacionId: ID!
        fechaInicio: String!
        fechaFin: String!
        metodoPago: String!
    }

    type Query {
        "Reservas de un usuario específico"
        misReservas(userId: ID!): [Reserva!]!

        "Detalle de una reserva puntual"
        reserva(id: ID!): Reserva

        "Catálogo de hoteles disponibles"
        hoteles: [Hotel!]!
    }

    type Mutation {
        "Crea la reserva y dispara el cobro en el Servicio de Pagos"
        crearReserva(datos: CrearReservaInput!): Reserva!

        "Cancela una reserva existente"
        cancelarReserva(id: ID!): Reserva!
    }
"""
