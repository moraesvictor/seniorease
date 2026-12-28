package br.com.seniorease.alarm

import android.content.Context
import android.os.UserManager
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject

data class Access(val apiUrl: String, val token: String, val personId: String)

object Vault {
  private const val KEYSTORE = "AndroidKeyStore"
  private const val ALIAS = "seniorease-access"
  private const val CIPHER = "AES/GCM/NoPadding"
  private const val VALUE = "access"

  fun save(context: Context, access: Access) {
    val plain = JSONObject()
      .put("apiUrl", access.apiUrl)
      .put("token", access.token)
      .put("personId", access.personId)
      .toString()
    val cipher = Cipher.getInstance(CIPHER).apply { init(Cipher.ENCRYPT_MODE, secret()) }
    val value = listOf(cipher.iv, cipher.doFinal(plain.toByteArray()))
      .joinToString(".") { Base64.encodeToString(it, Base64.NO_WRAP) }
    prefs(context).edit().putString(VALUE, value).commit()
  }

  fun read(context: Context): Access? {
    if (!isUnlocked(context)) return null
    return try {
      val (iv, data) = prefs(context).getString(VALUE, null)
        ?.split(".")
        ?.map { Base64.decode(it, Base64.NO_WRAP) }
        ?: return null
      val cipher = Cipher.getInstance(CIPHER)
        .apply { init(Cipher.DECRYPT_MODE, secret(), GCMParameterSpec(128, iv)) }
      val json = JSONObject(String(cipher.doFinal(data)))
      Access(json.getString("apiUrl"), json.getString("token"), json.getString("personId"))
    } catch (error: Exception) {
      null
    }
  }

  fun clear(context: Context) {
    if (!isUnlocked(context)) return
    prefs(context).edit().clear().commit()
    try {
      keystore().deleteEntry(ALIAS)
    } catch (error: Exception) {
      return
    }
  }

  fun isUnlocked(context: Context) =
    (context.getSystemService(Context.USER_SERVICE) as UserManager).isUserUnlocked

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences("seniorease-access", Context.MODE_PRIVATE)

  private fun keystore() = KeyStore.getInstance(KEYSTORE).apply { load(null) }

  private fun secret(): SecretKey {
    (keystore().getKey(ALIAS, null) as? SecretKey)?.let { return it }
    val spec = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .build()
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE).apply { init(spec) }.generateKey()
  }
}
