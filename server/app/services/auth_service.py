from datetime import UTC, datetime, timedelta
from uuid import uuid4

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings
from app.db.local_store import LocalJsonStore
from app.models.auth import AuthLoginRequest, AuthRegisterRequest, AuthResponse, UserResponse


pwd_context = CryptContext(
    schemes=["pbkdf2_sha256", "bcrypt"],
    deprecated="auto",
)


class AuthService:
    def __init__(self) -> None:
        self.store = LocalJsonStore(settings.storage_dir / "users.json")

    def register(self, payload: AuthRegisterRequest) -> AuthResponse:
        users = self.store.read()
        existing = next(
            (user for user in users if user["email"].lower() == payload.email.lower()),
            None,
        )
        if existing is not None:
            raise ValueError("An account with this email already exists.")

        user = {
            "user_id": str(uuid4()),
            "name": payload.name.strip(),
            "email": payload.email.lower(),
            "password_hash": pwd_context.hash(payload.password),
            "created_at": datetime.now(UTC).isoformat(),
        }
        users.append(user)
        self.store.write(users)
        return self._build_auth_response(user)

    def login(self, payload: AuthLoginRequest) -> AuthResponse:
        user = self._get_user_record_by_email(payload.email)
        if user is None or not pwd_context.verify(payload.password, user["password_hash"]):
            raise ValueError("Invalid email or password.")
        return self._build_auth_response(user)

    def get_user(self, user_id: str) -> UserResponse:
        users = self.store.read()
        user = next((item for item in users if item["user_id"] == user_id), None)
        if user is None:
            raise ValueError("User not found.")
        return self._serialize_user(user)

    def decode_token(self, token: str) -> UserResponse:
        try:
            payload = jwt.decode(
                token,
                settings.auth_secret_key,
                algorithms=[settings.auth_algorithm],
            )
        except JWTError as exc:
            raise ValueError("Invalid authentication token.") from exc

        user_id = payload.get("sub")
        if not user_id:
            raise ValueError("Authentication token is missing a subject.")
        return self.get_user(user_id)

    def _build_auth_response(self, user: dict) -> AuthResponse:
        access_token = self._create_access_token(user["user_id"])
        return AuthResponse(
            access_token=access_token,
            user=self._serialize_user(user),
        )

    def _create_access_token(self, user_id: str) -> str:
        expires_at = datetime.now(UTC) + timedelta(minutes=settings.auth_access_token_expire_minutes)
        payload = {
            "sub": user_id,
            "exp": expires_at,
        }
        return jwt.encode(payload, settings.auth_secret_key, algorithm=settings.auth_algorithm)

    def _serialize_user(self, user: dict) -> UserResponse:
        return UserResponse(
            user_id=user["user_id"],
            name=user["name"],
            email=user["email"],
        )

    def _get_user_record_by_email(self, email: str) -> dict | None:
        users = self.store.read()
        return next((user for user in users if user["email"].lower() == email.lower()), None)
