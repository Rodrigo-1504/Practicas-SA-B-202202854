CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    -- nombre, apellido y correo se guardan cifrados con AES (texto, no plano)
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT NOT NULL,
    email_hash TEXT NOT NULL UNIQUE, -- hash determinístico para poder buscar por correo sin desencriptar todo
    password_hash TEXT NOT NULL,     -- bcrypt, NO AES (nunca se necesita desencriptar una contraseña)
    role VARCHAR(20) NOT NULL CHECK (role IN ('Admin', 'Cliente')),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email_hash ON users (email_hash);
