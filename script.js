// API Configuration
const API_BASE = 'https://api.coingecko.com/api/v3';
let currency = 'usd';
let allCoins = [];
let watchlist = [];
let currentCoin = null;
let chart = null;
let refreshInterval = null;

// Elements
const currencySelector = document.getElementById('currencySelector');
const refreshBtn = document.getElementById('refreshBtn');
const searchInput = document.getElementById('searchInput');
const searchResults = document.getElementById('searchResults');
const cryptoTableBody = document.getElementById('cryptoTableBody');
const watchlistList = document.getElementById('watchlistList');
const watchlistCount = document.getElementById('watchlistCount');
const moversList = document.getElementById('moversList');
const coinDetails = document.getElementById('coinDetails');
const addToWatchlistBtn = document.getElementById('addToWatchlist');
const loadingOverlay = document.getElementById('loadingOverlay');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadWatchlist();
    fetchGlobalData();
    fetchTopCoins();
    startAutoRefresh();
});

// API Calls
async function fetchGlobalData() {
    try {
        const res = await fetch(`${API_BASE}/global`);
        const data = await res.json();
        const global = data.data;
        
        document.getElementById('totalMarketCap').textContent = formatCurrency(global.total_market_cap[currency]);
        document.getElementById('totalVolume').textContent = formatCurrency(global.total_volume[currency]);
        document.getElementById('btcDominance').textContent = global.market_cap_percentage.btc.toFixed(1) + '%';
        document.getElementById('activeCryptos').textContent = global.active_cryptocurrencies.toLocaleString();
    } catch (error) {
        console.error('Error fetching global data:', error);
    }
}

async function fetchTopCoins() {
    try {
        const res = await fetch(`${API_BASE}/coins/markets?vs_currency=${currency}&order=market_cap_desc&per_page=50&page=1&sparkline=false&price_change_percentage=24h`);
        allCoins = await res.json();
        renderCryptoTable();
        renderTopMovers('gainers');
    } catch (error) {
        console.error('Error fetching coins:', error);
        cryptoTableBody.innerHTML = '<tr><td colspan="7" class="loading-row">Error loading data. Please refresh.</td></tr>';
    }
}

async function fetchCoinDetails(coinId) {
    loadingOverlay.classList.remove('hidden');
    try {
        const res = await fetch(`${API_BASE}/coins/${coinId}?localization=false&tickers=false&community_data=false&developer_data=false`);
        const coin = await res.json();
        displayCoinDetails(coin);
        await fetchChartData(coinId, 1);
    } catch (error) {
        console.error('Error fetching coin details:', error);
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

async function fetchChartData(coinId, days) {
    try {
        const res = await fetch(`${API_BASE}/coins/${coinId}/market_chart?vs_currency=${currency}&days=${days}`);
        const data = await res.json();
        renderChart(data.prices);
    } catch (error) {
        console.error('Error fetching chart data:', error);
    }
}

// Render Functions
function renderCryptoTable() {
    cryptoTableBody.innerHTML = allCoins.map((coin, index) => {
        const isPositive = coin.price_change_percentage_24h >= 0;
        return `
            <tr onclick="fetchCoinDetails('${coin.id}')">
                <td>${index + 1}</td>
                <td>
                    <div class="coin-cell">
                        <img src="${coin.image}" alt="${coin.name}" class="coin-img">
                        <div>
                            <div class="coin-name-cell">${coin.name}</div>
                            <div class="coin-symbol-cell">${coin.symbol}</div>
                        </div>
                    </div>
                </td>
                <td>${getCurrencySymbol()}${formatNumber(coin.current_price)}</td>
                <td class="${isPositive ? 'positive' : 'negative'}">
                    ${isPositive ? '▲' : '▼'} ${Math.abs(coin.price_change_percentage_24h).toFixed(2)}%
                </td>
                <td>${formatCurrency(coin.market_cap)}</td>
                <td>${formatCurrency(coin.total_volume)}</td>
                <td>
                    <button class="btn-add-watch" onclick="event.stopPropagation(); toggleWatchlist('${coin.id}')">
                        ${watchlist.includes(coin.id) ? '✓' : '+'}
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function displayCoinDetails(coin) {
    currentCoin = coin.id;
    const isPositive = coin.market_data.price_change_percentage_24h >= 0;
    
    document.getElementById('coinImage').src = coin.image.large;
    document.getElementById('coinName').textContent = coin.name;
    document.getElementById('coinSymbol').textContent = coin.symbol.toUpperCase();
    document.getElementById('currentPrice').textContent = getCurrencySymbol() + formatNumber(coin.market_data.current_price[currency]);
    
    const priceChange = document.getElementById('priceChange');
    priceChange.className = `price-change ${isPositive ? 'positive' : 'negative'}`;
    priceChange.querySelector('.change-value').textContent = `${isPositive ? '+' : ''}${getCurrencySymbol()}${Math.abs(coin.market_data.price_change_24h).toFixed(2)}`;
    priceChange.querySelector('.change-percent').textContent = `(${isPositive ? '+' : ''}${coin.market_data.price_change_percentage_24h.toFixed(2)}%)`;
    
    document.getElementById('high24h').textContent = getCurrencySymbol() + formatNumber(coin.market_data.high_24h[currency]);
    document.getElementById('low24h').textContent = getCurrencySymbol() + formatNumber(coin.market_data.low_24h[currency]);
    document.getElementById('marketCap').textContent = formatCurrency(coin.market_data.market_cap[currency]);
    document.getElementById('volume').textContent = formatCurrency(coin.market_data.total_volume[currency]);
    document.getElementById('circulatingSupply').textContent = formatNumber(coin.market_data.circulating_supply) + ' ' + coin.symbol.toUpperCase();
    document.getElementById('ath').textContent = getCurrencySymbol() + formatNumber(coin.market_data.ath[currency]);
    
    updateWatchlistButton();
    coinDetails.classList.remove('hidden');
}

function renderChart(prices) {
    const canvas = document.getElementById('cryptoChart');
    const ctx = canvas.getContext('2d');
    
    if (chart) chart.destroy();
    
    const labels = prices.map(p => new Date(p[0]).toLocaleTimeString());
    const values = prices.map(p => p[1]);
    const isPositive = values[values.length - 1] >= values[0];
    
    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Price',
                data: values,
                borderColor: isPositive ? '#16c784' : '#ea3943',
                backgroundColor: isPositive ? 'rgba(22, 199, 132, 0.1)' : 'rgba(234, 57, 67, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 0,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: '#1a1a1a',
                    titleColor: '#ffffff',
                    bodyColor: '#ffffff',
                    borderColor: '#333333',
                    borderWidth: 1,
                    callbacks: {
                        label: (context) => getCurrencySymbol() + formatNumber(context.parsed.y)
                    }
                }
            },
            scales: {
                x: {
                    display: false
                },
                y: {
                    grid: { color: '#333333' },
                    ticks: { 
                        color: '#a0a0a0',
                        callback: (value) => getCurrencySymbol() + formatNumber(value)
                    }
                }
            }
        }
    });
}

// Search
let searchTimeout;
searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    const query = e.target.value.toLowerCase();
    
    if (query.length === 0) {
        searchResults.innerHTML = '';
        return;
    }
    
    searchTimeout = setTimeout(() => {
        const results = allCoins.filter(coin => 
            coin.name.toLowerCase().includes(query) || 
            coin.symbol.toLowerCase().includes(query)
        ).slice(0, 5);
        
        searchResults.innerHTML = results.map(coin => `
            <div class="search-result-item" onclick="fetchCoinDetails('${coin.id}')">
                <img src="${coin.image}" alt="${coin.name}" class="search-result-img">
                <div class="result-info">
                    <div class="result-name">${coin.name}</div>
                    <div class="result-symbol">${coin.symbol}</div>
                </div>
            </div>
        `).join('');
    }, 300);
});

// Watchlist
function loadWatchlist() {
    const saved = localStorage.getItem('cryptoWatchlist');
    watchlist = saved ? JSON.parse(saved) : [];
    renderWatchlist();
}

function saveWatchlist() {
    localStorage.setItem('cryptoWatchlist', JSON.stringify(watchlist));
}

function toggleWatchlist(coinId) {
    if (watchlist.includes(coinId)) {
        watchlist = watchlist.filter(id => id !== coinId);
    } else {
        watchlist.push(coinId);
    }
    saveWatchlist();
    renderWatchlist();
    renderCryptoTable();
    if (currentCoin) updateWatchlistButton();
}

function renderWatchlist() {
    watchlistCount.textContent = watchlist.length;
    
    if (watchlist.length === 0) {
        watchlistList.innerHTML = '<p class="empty-state">Add coins to your watchlist</p>';
        return;
    }
    
    const watchlistCoins = allCoins.filter(coin => watchlist.includes(coin.id));
    
    watchlistList.innerHTML = watchlistCoins.map(coin => {
        const isPositive = coin.price_change_percentage_24h >= 0;
        return `
            <div class="watchlist-item" onclick="fetchCoinDetails('${coin.id}')">
                <div class="watchlist-left">
                    <img src="${coin.image}" alt="${coin.name}" class="watchlist-img">
                    <div class="watchlist-symbol">${coin.symbol}</div>
                </div>
                <div class="watchlist-price">
                    <div class="watchlist-value">${getCurrencySymbol()}${formatNumber(coin.current_price)}</div>
                    <div class="watchlist-change ${isPositive ? 'positive' : 'negative'}">
                        ${isPositive ? '+' : ''}${coin.price_change_percentage_24h.toFixed(2)}%
                    </div>
                </div>
                <button class="btn-remove" onclick="event.stopPropagation(); toggleWatchlist('${coin.id}')">×</button>
            </div>
        `;
    }).join('');
}

function updateWatchlistButton() {
    const isInWatchlist = watchlist.includes(currentCoin);
    addToWatchlistBtn.textContent = isInWatchlist ? '✓ In Watchlist' : '+ Add to Watchlist';
    addToWatchlistBtn.classList.toggle('added', isInWatchlist);
}

addToWatchlistBtn.addEventListener('click', () => {
    if (currentCoin) toggleWatchlist(currentCoin);
});

// Top Movers
document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        renderTopMovers(tab.dataset.tab);
    });
});

function renderTopMovers(type) {
    const sorted = [...allCoins].sort((a, b) => 
        type === 'gainers' 
            ? b.price_change_percentage_24h - a.price_change_percentage_24h
            : a.price_change_percentage_24h - b.price_change_percentage_24h
    ).slice(0, 5);
    
    moversList.innerHTML = sorted.map(coin => {
        const isPositive = coin.price_change_percentage_24h >= 0;
        return `
            <div class="mover-item">
                <div class="mover-left">
                    <img src="${coin.image}" alt="${coin.name}" class="mover-img">
                    <div>
                        <div>${coin.symbol.toUpperCase()}</div>
                        <div style="font-size: 0.85rem; color: var(--text-secondary);">${getCurrencySymbol()}${formatNumber(coin.current_price)}</div>
                    </div>
                </div>
                <div class="mover-change ${isPositive ? 'positive' : 'negative'}">
                    ${isPositive ? '+' : ''}${coin.price_change_percentage_24h.toFixed(2)}%
                </div>
            </div>
        `;
    }).join('');
}

// Chart Period
document.querySelectorAll('.chart-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.chart-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (currentCoin) fetchChartData(currentCoin, btn.dataset.period);
    });
});

// Currency
currencySelector.addEventListener('change', (e) => {
    currency = e.target.value;
    fetchGlobalData();
    fetchTopCoins();
    if (currentCoin) fetchCoinDetails(currentCoin);
});

// Refresh
refreshBtn.addEventListener('click', () => {
    fetchGlobalData();
    fetchTopCoins();
    if (currentCoin) fetchCoinDetails(currentCoin);
});

function startAutoRefresh() {
    refreshInterval = setInterval(() => {
        fetchGlobalData();
        fetchTopCoins();
        if (currentCoin) fetchCoinDetails(currentCoin);
    }, 30000); // 30 seconds
}

// Utility Functions
function formatNumber(num) {
    if (num >= 1) return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 });
}

function formatCurrency(num) {
    if (num >= 1e12) return getCurrencySymbol() + (num / 1e12).toFixed(2) + 'T';
    if (num >= 1e9) return getCurrencySymbol() + (num / 1e9).toFixed(2) + 'B';
    if (num >= 1e6) return getCurrencySymbol() + (num / 1e6).toFixed(2) + 'M';
    return getCurrencySymbol() + num.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

function getCurrencySymbol() {
    const symbols = { usd: '$', eur: '€', inr: '₹' };
    return symbols[currency] || '$';
}
