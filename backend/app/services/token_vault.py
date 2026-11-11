import base64
from cryptography.fernet import Fernet
from app.config import settings


class TokenVault:
    """
    Encrypts and decrypts OAuth access tokens at rest using Fernet symmetric encryption.
    """
    def __init__(self, key: str = None):
        raw_key = key or settings.TOKEN_ENCRYPTION_KEY
        try:
            self._fernet = Fernet(raw_key.encode("utf-8") if isinstance(raw_key, str) else raw_key)
        except Exception:
            # Fallback for dev if invalid key provided
            padded = (settings.SECRET_KEY.ljust(32)[:32]).encode("utf-8")
            valid_key = base64.urlsafe_b64encode(padded)
            self._fernet = Fernet(valid_key)

    def encrypt(self, plain_token: str) -> str:
        if not plain_token:
            return ""
        encrypted_bytes = self._fernet.encrypt(plain_token.encode("utf-8"))
        return encrypted_bytes.decode("utf-8")

    def decrypt(self, encrypted_token: str) -> str:
        if not encrypted_token:
            return ""
        decrypted_bytes = self._fernet.decrypt(encrypted_token.encode("utf-8"))
        return decrypted_bytes.decode("utf-8")


token_vault = TokenVault()
