/**
 * User: representa la forma de un usuario ya "desempaquetado"
 * (con campos sensibles descifrados) para uso dentro de la app.
 * No contiene lógica; es solo una estructura de datos (SRP).
 */
class User {
  constructor({ id, firstName, lastName, email, role, createdAt }) {
    this.id = id;
    this.firstName = firstName;
    this.lastName = lastName;
    this.email = email;
    this.role = role;
    this.createdAt = createdAt;
  }

  toPublicJSON() {
    return {
      id: this.id,
      firstName: this.firstName,
      lastName: this.lastName,
      email: this.email,
      role: this.role,
    };
  }
}

module.exports = User;
