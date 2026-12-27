package com.hmis.cbpvalidator

import android.annotation.SuppressLint
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.PopupMenu
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.hmis.cbpvalidator.databinding.ActivityMainBinding
import org.json.JSONTokener

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding

    private val cbpFillScript: String by lazy {
        assets.open("cbp_fill.js").bufferedReader().use { it.readText() }
    }

    private val screenSmearsScript: String by lazy {
        assets.open("screen_smears.js").bufferedReader().use { it.readText() }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        applyWindowInsets()
        applyDevToolsPreference()
        setupWebView()
        setupControls()
        setupBackNavigation()

        val startUrl = intent.getStringExtra(EXTRA_START_URL) ?: HMIS_URL
        if (savedInstanceState != null) {
            binding.webView.restoreState(savedInstanceState)
        } else {
            binding.webView.loadUrl(startUrl)
        }
    }

    private fun applyDevToolsPreference() {
        val prefs = getSharedPreferences(LoginActivity.PREFS_NAME, MODE_PRIVATE)
        val enabled = prefs.getBoolean(LoginActivity.KEY_DEVTOOLS_ENABLED, false)
        WebView.setWebContentsDebuggingEnabled(enabled)
    }

    private fun applyWindowInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(binding.rootContainer) { view, insets ->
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

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(binding.webView, true)

        binding.webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)

        binding.webView.settings.apply {
            cacheMode = WebSettings.LOAD_DEFAULT
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION")
            databaseEnabled = true
            setSupportZoom(true)
            builtInZoomControls = true
            displayZoomControls = false
            loadWithOverviewMode = true
            useWideViewPort = true
            offscreenPreRaster = true
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            javaScriptCanOpenWindowsAutomatically = true
        }

        binding.webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url ?: return false
                val scheme = url.scheme?.lowercase()
                if (scheme == "http" || scheme == "https") {
                    return false
                }
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, url))
                    true
                } catch (_: Exception) {
                    false
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                CookieManager.getInstance().flush()
            }
        }

        binding.webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (newProgress in 1..99) {
                    binding.progressBar.visibility = View.VISIBLE
                    binding.progressBar.progress = newProgress
                } else {
                    binding.progressBar.visibility = View.GONE
                }
            }

            override fun onJsAlert(
                view: WebView?,
                url: String?,
                message: String?,
                result: JsResult?
            ): Boolean {
                MaterialAlertDialogBuilder(this@MainActivity)
                    .setTitle(R.string.app_name)
                    .setMessage(message ?: "")
                    .setPositiveButton(R.string.ok) { _, _ -> result?.confirm() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }

            override fun onJsConfirm(
                view: WebView?,
                url: String?,
                message: String?,
                result: JsResult?
            ): Boolean {
                MaterialAlertDialogBuilder(this@MainActivity)
                    .setTitle(R.string.app_name)
                    .setMessage(message ?: "")
                    .setPositiveButton(android.R.string.ok) { _, _ -> result?.confirm() }
                    .setNegativeButton(android.R.string.cancel) { _, _ -> result?.cancel() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }

            override fun onJsPrompt(
                view: WebView?,
                url: String?,
                message: String?,
                defaultValue: String?,
                result: JsPromptResult?
            ): Boolean {
                val input = EditText(this@MainActivity).apply {
                    setText(defaultValue ?: "")
                }
                MaterialAlertDialogBuilder(this@MainActivity)
                    .setTitle(R.string.app_name)
                    .setMessage(message ?: "")
                    .setView(input)
                    .setPositiveButton(android.R.string.ok) { _, _ ->
                        result?.confirm(input.text.toString())
                    }
                    .setNegativeButton(android.R.string.cancel) { _, _ -> result?.cancel() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }
        }
    }

    private fun setupControls() {
        binding.fabCbpFill.setOnClickListener {
            runJsAndShowDialog(cbpFillScript, R.string.cbp_result_title)
        }

        binding.fabCbpFill.setOnLongClickListener { anchor ->
            showQuickMenu(anchor)
            true
        }

        binding.fabScreenSmears.setOnClickListener {
            runJsAndShowDialog(screenSmearsScript, R.string.smear_result_title)
        }

        binding.fabReload.setOnClickListener {
            binding.webView.reload()
        }

        binding.fabHome.setOnClickListener {
            binding.webView.loadUrl(HMIS_URL)
        }

        binding.btnLogout.setOnClickListener {
            logout()
        }
    }

    private fun showQuickMenu(anchor: View) {
        PopupMenu(this, anchor).apply {
            menu.add(0, MENU_RELOAD, 0, R.string.menu_reload)
            menu.add(0, MENU_HOME, 1, R.string.menu_home)
            menu.add(0, MENU_LOGOUT, 2, R.string.logout)
            setOnMenuItemClickListener { item ->
                when (item.itemId) {
                    MENU_RELOAD -> {
                        binding.webView.reload()
                        true
                    }
                    MENU_HOME -> {
                        binding.webView.loadUrl(HMIS_URL)
                        true
                    }
                    MENU_LOGOUT -> {
                        logout()
                        true
                    }
                    else -> false
                }
            }
            show()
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

    private fun runJsAndShowDialog(script: String, titleResId: Int) {
        binding.webView.evaluateJavascript(script) { rawResult ->
            val decoded = decodeJsResult(rawResult)
            MaterialAlertDialogBuilder(this)
                .setTitle(titleResId)
                .setMessage(decoded)
                .setPositiveButton(R.string.ok, null)
                .show()
        }
    }

    private fun decodeJsResult(rawResult: String?): String {
        if (rawResult.isNullOrBlank() || rawResult == "null") {
            return "No result returned from page."
        }
        return try {
            JSONTokener(rawResult).nextValue()?.toString() ?: rawResult
        } catch (_: Exception) {
            rawResult
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (binding.webView.canGoBack()) {
                    binding.webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        binding.webView.saveState(outState)
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onDestroy() {
        binding.webView.destroy()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_START_URL = "extra_start_url"
        private const val HMIS_URL = "https://tgehmis.dcservices.in/AHIMSG5/hissso/loginLogin"
        private const val MENU_RELOAD = 1
        private const val MENU_HOME = 2
        private const val MENU_LOGOUT = 3
    }
}
