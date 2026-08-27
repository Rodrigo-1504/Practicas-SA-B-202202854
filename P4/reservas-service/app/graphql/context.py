def build_context(request):
    user_id = request.headers.get("X-User-Id")
    role = request.headers.get("X-User-Role")

    user = {"id": int(user_id), "role": role} if user_id else None

    return {"user": user, "request": request}
