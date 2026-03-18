# Order Integration - Fixes Summary

**Date:** March 17, 2026  
**Project:** Order Integration Spring Boot Application

---

## Issues Resolved

### 1. CSS Not Rendering in UI ❌ → ✅

**Problem:** PicoCSS framework failing to load from unpkg.com CDN (blocked/unreachable)  
**Impact:** No styling on the web pages  
**Root Cause:** Corporate network blocking unpkg.com CDN

**Files Fixed:**
- `src/main/resources/templates/layout.html`
- `src/main/resources/templates/order-form.html`
- `src/main/resources/templates/order-history.html`
- `src/main/resources/templates/order-status.html`

**Changes:**
```html
<!-- Before -->
<link rel="stylesheet" href="https://unpkg.com/@picocss/pico@2/css/pico.min.css">
<link rel="stylesheet" th:href="@{/css/style.css}">

<!-- After -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@picocss/pico@2/css/pico.min.css">
<link rel="stylesheet" th:href="@{/css/style.css?v=2}">
```

**Solution:** Changed CDN from `unpkg.com` to `cdn.jsdelivr.net` and added cache-busting parameter

---

### 2. HTMX Library Not Loading ❌ → ✅

**Problem:** HTMX library failing to load from unpkg.com CDN  
**Impact:** Item picker not working - all HTMX attributes (hx-get, hx-target, etc.) were inactive  
**Root Cause:** Same network blocking issue as PicoCSS

**Files Fixed:**
- `src/main/resources/templates/layout.html`
- `src/main/resources/templates/order-form.html`

**Changes:**
```html
<!-- Before -->
<script src="https://unpkg.com/htmx.org@2.0.4"></script>

<!-- After -->
<script src="https://cdn.jsdelivr.net/npm/htmx.org@2.0.4/dist/htmx.min.js" 
        integrity="sha384-HGfztofotfshcF7+8n44JQL2oJmowVChPTg48S+jvZoztPfvwD79OC/LTtG6dMp+" 
        crossorigin="anonymous"></script>
```

**Solution:** Changed HTMX CDN from `unpkg.com` to `cdn.jsdelivr.net` with integrity check

---

### 3. Item Picker Not Updating UI ❌ → ✅

**Problem:** HTMX wasn't replacing the item picker container when environment was selected  
**Impact:** No visual feedback when selecting environment - item picker remained static  
**Root Cause:** DOM conflict - fragment had same ID as target container, default swap behavior didn't work

**File Fixed:**
- `src/main/resources/templates/order-form.html`

**Changes:**
```html
<!-- Before -->
<select id="manual-env" name="environment" required
        hx-get="/items/lookup"
        hx-target="#item-picker-container"
        hx-trigger="change"
        ...>

<!-- After -->
<select id="manual-env" name="environment" required
        hx-get="/items/lookup"
        hx-target="#item-picker-container"
        hx-swap="outerHTML"                    ← Added this
        hx-trigger="change"
        ...>
```

**Solution:** Added `hx-swap="outerHTML"` to replace entire container instead of inner content

---

### 4. Duplicate Environment Parameter ❌ → ✅

**Problem:** HTMX sending `environment` parameter twice in the request  
**URL Example:** `/items/lookup?environment=App10_OCI&environment=`  
**Impact:** Spring Boot receives "App10_OCI," (with comma) due to duplicate parameter merging  
**Root Cause:** `hx-include` duplicating the triggering element's value (already included automatically)

**File Fixed:**
- `src/main/resources/templates/order-form.html`

**Changes:**
```html
<!-- Before -->
<select name="environment"
        hx-get="/items/lookup"
        hx-include="[name='environment']"    ← Removed this line
        hx-vals='{"prodLine": "HFG"}'>

<!-- After -->
<select name="environment"
        hx-get="/items/lookup"
        hx-vals='{"prodLine": "HFG"}'>       ← Clean - no duplication
```

**Solution:** Removed `hx-include` attribute since HTMX automatically includes the triggering element's value

---


**Problem:** All environment configs referenced `./certs/MacysRootCA.pem` but file didn't exist  
**Impact:** JMS SSL connection to TIBCO EMS failed with file not found error  
**Root Cause:** Certificate file naming mismatch

**File Created:**
- `certs/MacysRootCA.pem`

**Command Used:**
```powershell
Copy-Item ".\certs\MSTROOTCA.pem" -Destination ".\certs\MacysRootCA.pem"
```

**Available Certificates:**
- `WMSESSNP.P12` - Client identity certificate (PKCS#12 keystore)
- `MacysRootCA.pem` - Trusted CA certificate (created)
- `MSTROOTCA.pem` - MST Root CA certificate
- `MSTEnterpriseCA01.pem` - Enterprise CA certificate

**Solution:** Created missing certificate by copying from existing MSTROOTCA.pe