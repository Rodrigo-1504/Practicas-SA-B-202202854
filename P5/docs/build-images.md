# Construcción de imágenes Docker

Las imágenes se construyen desde el código fuente en `/P4/`.

## Prerequisito

Estar parado en la raíz del repositorio: `Practicas-SA-B-202202854/`

## Build y push de todas las imágenes

```bash
# Gateway (Node.js)
docker build -t 202202854/sa-gateway:1.0.0 ./P4/gateway
docker push 202202854/sa-gateway:1.0.0

# Auth (Node.js)
docker build -t 202202854/sa-auth:1.0.0 ./P4/backend-auth
docker push 202202854/sa-auth:1.0.0

# Users (Node.js)
docker build -t 202202854/sa-users:1.0.0 ./P4/usuarios-service
docker push 202202854/sa-users:1.0.0

# Reservations (Python)
docker build -t 202202854/sa-reservations:1.0.0 ./P4/reservas-service
docker push 202202854/sa-reservations:1.0.0

# Payments (Python)
docker build -t 202202854/sa-payments:1.0.0 ./P4/pagos-service
docker push 202202854/sa-payments:1.0.0

# Reviews (Node.js)
docker build -t 202202854/sa-reviews:1.0.0 ./P4/reseñas-service
docker push 202202854/sa-reviews:1.0.0
```
