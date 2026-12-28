"""
Heuser College CS CRP — Multi-Service Web Server
Platform backend built with Python Flask.
Serves:
  - /          : Home page with navigation to all components
  - /game      : Interactive Homework 6 virtual pet game
  - /portfolio : Unconventional Homework 8 cyber-chamber portfolio
  - /api       : Live data Holographic API Explorer (PokeAPI + Advice Slip API)
  - /embedded  : Homework 10 Project 6: ADC Live Sensor Scope and Noise Filter
  - /Homework_7: Link to deployed Homework 7 GitHub Pages site
  - 404        : Custom sci-fi themed error page
"""

import os
import time
import requests
from flask import Flask, render_template, send_from_directory, jsonify, request, redirect, abort

app = Flask(__name__)

# Base directories
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
GAME_DIR = os.path.join(BASE_DIR, 'Homework_6')
PORTFOLIO_DIR = os.path.join(BASE_DIR, 'Homework_8')
EMBEDDED_DIR = os.path.join(BASE_DIR, 'embedded')

# Fallback in case folders are named game / portfolio
if not os.path.exists(GAME_DIR) and os.path.exists(os.path.join(BASE_DIR, 'game')):
    GAME_DIR = os.path.join(BASE_DIR, 'game')
if not os.path.exists(PORTFOLIO_DIR) and os.path.exists(os.path.join(BASE_DIR, 'portfolio')):
    PORTFOLIO_DIR = os.path.join(BASE_DIR, 'portfolio')

# ==============================================================================
# SERVER-SIDE IN-MEMORY CACHE (Bonus Requirement 1)
# Remembers recent API responses for 10 minutes to minimize external calls
# ==============================================================================
API_CACHE = {}
CACHE_TTL = 600  # 10 minutes in seconds

def get_cached(key):
    """Retrieve item from cache if not expired."""
    if key in API_CACHE:
        data, timestamp = API_CACHE[key]
        if time.time() - timestamp < CACHE_TTL:
            return data
    return None

def set_cached(key, data):
    """Store item in cache with current timestamp."""
    API_CACHE[key] = (data, time.time())


# ==============================================================================
# PRIMARY USER-FACING ROUTES (Requirements 2, 3, 4, 5)
# ==============================================================================

@app.route('/')
def home():
    """
    Route 1: Home page
    Presents three prominent interactive gateways: Game, Portfolio, and API Explorer.
    """
    return render_template('index.html')


@app.route('/game')
def game_redirect():
    """Redirect /game to /game/ so relative asset paths resolve correctly."""
    return redirect('/game/')


@app.route('/game/')
def game():
    """
    Route 2: Homework 6 Game
    Serves the copied Homework 6 virtual pet game (Mochi's Pet Care).
    """
    return send_from_directory(GAME_DIR, 'index.html')


@app.route('/game/<path:filename>')
def game_assets(filename):
    """Serve CSS, JS, and media assets for Homework 6."""
    return send_from_directory(GAME_DIR, filename)


@app.route('/portfolio')
def portfolio_redirect():
    """Redirect /portfolio to /portfolio/ so relative asset paths resolve correctly."""
    return redirect('/portfolio/')


@app.route('/portfolio/')
def portfolio():
    """
    Route 3: Homework 8 Portfolio
    Serves the copied unconventional cyber-chamber command deck portfolio.
    """
    return send_from_directory(PORTFOLIO_DIR, 'index.html')


@app.route('/portfolio/<path:filename>')
def portfolio_assets(filename):
    """
    Serve subpages (lore.html, projects.html, achievements.html, aspirations.html),
    CSS, JS, and image assets for Homework 8.
    """
    return send_from_directory(PORTFOLIO_DIR, filename)


@app.route('/api')
@app.route('/api/')
def api_explorer():
    """
    Route 4: API Explorer
    Presents the Holo-Deck Creature Vault featuring live PokeAPI telemetry,
    3D holographic battle cards, and tactical companion advice.
    """
    return render_template('api.html')


@app.route('/embedded')
def embedded_redirect():
    """Redirect /embedded to /embedded/ so relative asset paths resolve correctly."""
    return redirect('/embedded/')


@app.route('/embedded/')
def embedded():
    """
    Route 5: Homework 10 Project 6 Embedded
    Serves the ADC Live Sensor Scope and Noise Filter page.
    """
    return send_from_directory(EMBEDDED_DIR, 'index.html')


@app.route('/embedded/<path:filename>')
def embedded_assets(filename):
    """Serve CSS, JS, PNG, SVG, and media assets for Homework 10."""
    return send_from_directory(EMBEDDED_DIR, filename)


# ==============================================================================
# COMPATIBILITY & EXTERNAL LINKS (Requirement 4)
# ==============================================================================

@app.route('/Homework_7')
@app.route('/Homework_7/')
def homework_7():
    """
    Requirement 4: Homework 7 link preservation.
    Redirects to the live Homework 7 deployment on GitHub Pages.
    """
    return redirect('https://shafinirfan863-cmd.github.io/heuser/CS_CRP/Homework_6/')


@app.route('/Homework_6')
@app.route('/Homework_6/')
def hw6_alias():
    """Convenience redirect for direct Homework_6 paths."""
    return redirect('/game/')


@app.route('/Homework_8')
@app.route('/Homework_8/')
def hw8_alias():
    """Convenience redirect for direct Homework_8 paths."""
    return redirect('/portfolio/')


@app.route('/Homework_10')
@app.route('/Homework_10/')
def hw10_alias():
    """Convenience redirect for direct Homework_10 paths."""
    return redirect('/embedded/')


# ==============================================================================
# BACKEND API PROXY & CACHE ENDPOINTS (Bonus Requirements 1, 2, 4)
# ==============================================================================

@app.route('/api/creatures')
def api_creatures():
    """
    Cached API proxy returning initial creature roster.
    Bonus: Reduces network load and prevents external API rate limits.
    """
    limit = request.args.get('limit', 18, type=int)
    cache_key = f'roster_{limit}'
    cached_data = get_cached(cache_key)
    if cached_data:
        return jsonify(cached_data)

    featured_ids = [25, 6, 9, 3, 94, 150, 149, 131, 133, 143, 448, 384, 197, 282, 658, 778, 445, 59]
    results = []

    for pid in featured_ids[:limit]:
        item_cache_key = f'creature_{pid}'
        item = get_cached(item_cache_key)
        if not item:
            try:
                resp = requests.get(f'https://pokeapi.co/api/v2/pokemon/{pid}', timeout=4)
                if resp.status_code == 200:
                    item = resp.json()
                    set_cached(item_cache_key, item)
            except Exception:
                continue
        if item:
            results.append(item)

    data = {'count': len(results), 'results': results, 'cached': True}
    set_cached(cache_key, data)
    return jsonify(data)


@app.route('/api/creature/<id_or_name>')
def api_creature_detail(id_or_name):
    """
    Cached API proxy for individual creature telemetry.
    """
    key = f'creature_{id_or_name.lower()}'
    cached_data = get_cached(key)
    if cached_data:
        return jsonify(cached_data)

    try:
        resp = requests.get(f'https://pokeapi.co/api/v2/pokemon/{id_or_name.lower()}', timeout=5)
        if resp.status_code == 200:
            data = resp.json()
            set_cached(key, data)
            return jsonify(data)
        else:
            return jsonify({'error': 'Creature not found', 'status': resp.status_code}), resp.status_code
    except Exception as e:
        return jsonify({'error': str(e)}), 502


@app.route('/api/companion-quote')
def api_companion_quote():
    """
    Bonus Requirement 4: Second free API (Advice Slip API).
    Fetches real-time tactical companion wisdom to display in the vault.
    """
    cache_key = 'companion_quote'
    cached = get_cached(cache_key)
    if cached:
        return jsonify(cached)

    try:
        resp = requests.get('https://api.adviceslip.com/advice', timeout=4)
        if resp.status_code == 200:
            data = resp.json()
            set_cached(cache_key, data)
            return jsonify(data)
    except Exception:
        pass

    # Resilient fallback quote
    return jsonify({
        'slip': {
            'id': 42,
            'advice': 'Every creature carries an advantage when deployed with thoughtful strategy.'
        }
    })


# ==============================================================================
# CUSTOM 404 ERROR HANDLER (Requirement 4 & Bonus Requirement 3)
# ==============================================================================

@app.errorhandler(404)
def page_not_found(e):
    """
    Displays a custom, sci-fi themed 404 error page
    with helpful return navigation back to the home hub.
    """
    return render_template('404.html', path=request.path), 404


# ==============================================================================
# SERVER ENTRY POINT (Render & Local Execution)
# ==============================================================================

if __name__ == '__main__':
    # Render provides PORT as an environment variable; default to 5000 for local runs.
    port = int(os.environ.get('PORT', 5000))
    # Must listen on 0.0.0.0 for Render hosting.
    print(f"Starting Heuser Platform server on http://0.0.0.0:{port}")
    app.run(host='0.0.0.0', port=port, debug=False)
