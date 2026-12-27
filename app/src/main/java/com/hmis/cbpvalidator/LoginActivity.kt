package com.hmis.cbpvalidator

import android.content.Intent
import android.os.Bundle
import android.view.View
import android.view.inputmethod.EditorInfo
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import com.hmis.cbpvalidator.databinding.ActivityLoginBinding

class LoginActivity : AppCompatActivity() {

    private lateinit var binding: ActivityLoginBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityLoginBinding.inflate(layoutInflater)
        setContentView(binding.root)

        applyWindowInsets()
        setupActions()
    }

    private fun applyWindowInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(binding.loginRoot) { view, insets ->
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

    private fun setupActions() {
        binding.btnSignIn.setOnClickListener { attemptLogin() }

        binding.etPassword.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                attemptLogin()
                true
            } else {
                false
            }
        }
    }

    private fun attemptLogin() {
        binding.tvError.visibility = View.GONE

        if (!binding.cbDisclaimer.isChecked) {
            showError(getString(R.string.error_disclaimer_required))
            return
        }

        val username = binding.etUsername.text?.toString()?.trim().orEmpty()
        val password = binding.etPassword.text?.toString()?.trim().orEmpty()

        when {
            username.equals(PUBLIC_USER, ignoreCase = true) && password == PUBLIC_PASS -> {
                startActivity(Intent(this, MainActivity::class.java))
                finish()
            }
            username.equals(DEV_USER, ignoreCase = true) && password == DEV_PASS -> {
                startActivity(Intent(this, DevDashboardActivity::class.java))
                finish()
            }
            else -> {
                showError(getString(R.string.error_invalid_credentials))
            }
        }
    }

    private fun showError(message: String) {
        binding.tvError.text = message
        binding.tvError.visibility = View.VISIBLE
    }

    companion object {
        const val PREFS_NAME = "cbp_validator_prefs"
        const val KEY_DEVTOOLS_ENABLED = "devtools_enabled"

        private const val PUBLIC_USER = "Cbcgladiator+ultra"
        private const val PUBLIC_PASS = "Th@nkyoupawanforthisapp"
        private const val DEV_USER = "Emperorpawan+ultra"
        private const val DEV_PASS = "forthegreatergood."
    }
}
