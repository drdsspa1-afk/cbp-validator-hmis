package com.hmis.cbpvalidator

import android.annotation.SuppressLint
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.view.MenuItem
import android.webkit.WebView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import com.hmis.cbpvalidator.databinding.ActivityDevDashboardBinding

class DevDashboardActivity : AppCompatActivity() {

    private lateinit var binding: ActivityDevDashboardBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityDevDashboardBinding.inflate(layoutInflater)
        setContentView(binding.root)

        applyWindowInsets()
        setupToolbar()
        setupDashboard()
    }

    private fun applyWindowInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(binding.devRoot) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            view.updatePadding(
                left = bars.left,
                top = bars.top,
                right = bars.right,
                bottom = bars.bottom
            )
            insets
        }
    }

    private fun setupToolbar() {
        val logoutItem = binding.toolbar.menu.add(0, MENU_LOGOUT, 0, R.string.logout)
        logoutItem.setIcon(R.drawable.ic_logout)
        logoutItem.setShowAsAction(MenuItem.SHOW_AS_ACTION_ALWAYS or MenuItem.SHOW_AS_ACTION_WITH_TEXT)

        binding.toolbar.setOnMenuItemClickListener { item ->
            if (item.itemId == MENU_LOGOUT) {
                logout()
                true
            } else {
                false
            }
        }
    }

    @SuppressLint("HardwareIds")
    private fun setupDashboard() {
        val prefs = getSharedPreferences(LoginActivity.PREFS_NAME, MODE_PRIVATE)
        val devToolsEnabled = prefs.getBoolean(LoginActivity.KEY_DEVTOOLS_ENABLED, false)
        binding.switchDevTools.isChecked = devToolsEnabled
        WebView.setWebContentsDebuggingEnabled(devToolsEnabled)

        binding.switchDevTools.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(LoginActivity.KEY_DEVTOOLS_ENABLED, isChecked).apply()
            WebView.setWebContentsDebuggingEnabled(isChecked)
        }

        val androidId = Settings.Secure.getString(contentResolver, Settings.Secure.ANDROID_ID)
            ?: "Unavailable"
        binding.tvDeviceId.text = androidId

        binding.btnLaunchHmis.setOnClickListener {
            startActivity(Intent(this, MainActivity::class.java))
        }

        binding.btnOpenCustomUrl.setOnClickListener {
            val url = binding.etCustomUrl.text?.toString()?.trim().orEmpty()
            if (!url.startsWith("http://") && !url.startsWith("https://")) {
                binding.tilCustomUrl.error = getString(R.string.error_invalid_url)
                return@setOnClickListener
            }
            binding.tilCustomUrl.error = null
            val intent = Intent(this, MainActivity::class.java).apply {
                putExtra(MainActivity.EXTRA_START_URL, url)
            }
            startActivity(intent)
        }
    }

    private fun logout() {
        getSharedPreferences(LoginActivity.PREFS_NAME, MODE_PRIVATE).edit().clear().apply()
        WebView.setWebContentsDebuggingEnabled(false)
        val intent = Intent(this, LoginActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
        }
        startActivity(intent)
        finish()
    }

    companion object {
        private const val MENU_LOGOUT = 100
    }
}
