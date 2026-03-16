/**
 * ============================================================
 * ui.js - UIManager  (FIXED VERSION)
 *
 * Fixes:
 *  [A] hideReloadBar is now safe to call repeatedly (already was, kept clean)
 *  [B] Health bar colour uses proper three-zone gradient
 *  [C] Hit marker animation restart is robust
 * ============================================================
 */

class UIManager {
  constructor() {
    this.healthFill  = document.getElementById('health-bar-fill');
    this.healthVal   = document.getElementById('health-value');
    this.ammoMag     = document.getElementById('ammo-mag');
    this.ammoReserve = document.getElementById('ammo-reserve');
    this.enemyCount  = document.getElementById('enemies-count');
    this.crosshair   = document.getElementById('crosshair');
    this.reloadBar   = document.getElementById('reload-bar');
    this.reloadFill  = document.getElementById('reload-fill');
    this.killFeed    = document.getElementById('kill-feed');
    this.pickupMsg   = document.getElementById('pickup-msg');
    this.damageOvl   = document.getElementById('damage-overlay');
    this.hitMarker   = document.getElementById('hit-marker');
    this.ammoWarn    = document.getElementById('ammo-warning');

    this._pickupTimer  = null;
    this._hitMarkerTO  = null;
    this._reloadShown  = false;
  }

  // ----------------------------------------------------------
  // HEALTH
  // ----------------------------------------------------------
  updateHealth(hp, maxHp = 100) {
    const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    this.healthFill.style.width = pct + '%';
    this.healthVal.textContent  = Math.ceil(Math.max(0, hp));

    // FIX [B]: colour zones
    if (pct > 55) {
      this.healthFill.style.background = 'linear-gradient(90deg,#b71c1c,#e53935)';
    } else if (pct > 25) {
      this.healthFill.style.background = 'linear-gradient(90deg,#e65100,#ff8f00)';
    } else {
      this.healthFill.style.background = 'linear-gradient(90deg,#880e4f,#c62828)';
    }
  }

  // ----------------------------------------------------------
  // AMMO
  // ----------------------------------------------------------
  updateAmmo(mag, reserve) {
    this.ammoMag.textContent     = mag;
    this.ammoReserve.textContent = reserve;

    const isLow = mag <= 8 && mag > 0;
    this.ammoMag.classList.toggle('low', isLow);
    this.ammoWarn.style.display  = isLow ? 'block' : 'none';

    this.ammoMag.style.color = (mag === 0 && reserve === 0) ? '#f44336' : '';
  }

  // ----------------------------------------------------------
  // ENEMY COUNTER
  // ----------------------------------------------------------
  updateEnemyCount(count) {
    this.enemyCount.textContent = count;
    this.enemyCount.style.textShadow = '0 0 24px rgba(244,67,54,0.9)';
    setTimeout(() => { this.enemyCount.style.textShadow = ''; }, 450);
  }

  // ----------------------------------------------------------
  // RELOAD BAR
  // ----------------------------------------------------------
  showReloadBar(progress) {
    if (!this._reloadShown) {
      this.reloadBar.style.display = 'block';
      this._reloadShown = true;
    }
    this.reloadFill.style.width = (Math.min(1, progress) * 100) + '%';
  }

  hideReloadBar() {
    if (!this._reloadShown) return; // FIX [A]: no-op if already hidden
    this.reloadBar.style.display = 'none';
    this.reloadFill.style.width  = '0%';
    this._reloadShown = false;
  }

  // ----------------------------------------------------------
  // CROSSHAIR
  // ----------------------------------------------------------
  setAiming(isAiming) {
    this.crosshair.classList.toggle('aiming', isAiming);
  }

  // ----------------------------------------------------------
  // DAMAGE VIGNETTE
  // ----------------------------------------------------------
  showDamage() {
    this.damageOvl.classList.remove('flash');
    void this.damageOvl.offsetWidth; // force reflow to restart animation
    this.damageOvl.classList.add('flash');
  }

  // ----------------------------------------------------------
  // HIT MARKER
  // FIX [C]: robust animation restart
  // ----------------------------------------------------------
  showHitMarker() {
    if (this._hitMarkerTO) {
      clearTimeout(this._hitMarkerTO);
      this._hitMarkerTO = null;
    }
    this.hitMarker.style.display   = 'block';
    this.hitMarker.style.animation = 'none';
    void this.hitMarker.offsetWidth;
    this.hitMarker.style.animation = 'hitAnim 0.28s ease forwards';
    this._hitMarkerTO = setTimeout(() => {
      this.hitMarker.style.display = 'none';
    }, 280);
  }

  // ----------------------------------------------------------
  // KILL FEED
  // ----------------------------------------------------------
  addKill(message) {
    const el = document.createElement('div');
    el.className   = 'kill-entry';
    el.textContent = message;
    this.killFeed.appendChild(el);

    // Max 4 entries in feed
    while (this.killFeed.children.length > 4) {
      this.killFeed.removeChild(this.killFeed.firstChild);
    }

    setTimeout(() => { if (el.parentNode) el.remove(); }, 3100);
  }

  // ----------------------------------------------------------
  // PICKUP NOTIFICATION
  // ----------------------------------------------------------
  showPickup(message) {
    if (this._pickupTimer) {
      clearTimeout(this._pickupTimer);
      this._pickupTimer = null;
    }
    this.pickupMsg.textContent = message;
    this.pickupMsg.classList.remove('visible');
    void this.pickupMsg.offsetWidth;
    this.pickupMsg.classList.add('visible');
    this._pickupTimer = setTimeout(() => {
      this.pickupMsg.classList.remove('visible');
    }, 1900);
  }

  // ----------------------------------------------------------
  // SCREENS
  // ----------------------------------------------------------
  showVictory() { document.getElementById('victory-screen').style.display = 'flex'; this.hideHUD(); }
  showDefeat()  { document.getElementById('defeat-screen').style.display  = 'flex'; this.hideHUD(); }

  hideEndScreens() {
    document.getElementById('victory-screen').style.display = 'none';
    document.getElementById('defeat-screen').style.display  = 'none';
  }

  showHUD() { document.getElementById('hud').style.display = 'block'; }
  hideHUD() { document.getElementById('hud').style.display = 'none';  }
}