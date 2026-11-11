import pytest
from app.services.token_vault import token_vault


def test_token_vault_encrypt_and_decrypt():
    original = "EAABwzLixnjYBAK7...secret_meta_user_token_12345"
    encrypted = token_vault.encrypt(original)

    assert encrypted != original
    assert len(encrypted) > 20

    decrypted = token_vault.decrypt(encrypted)
    assert decrypted == original


def test_token_vault_empty():
    assert token_vault.encrypt("") == ""
    assert token_vault.decrypt("") == ""
