/// <reference types="highcharts/highstock" />

const { ethers } = window;



let provider = null;
let signer = null;
let contract = null;
let userAddress = null;
let tokenPrice = 0.001;


const connectWalletBtn = document.getElementById('connectWallet');
const walletInfo = document.getElementById('walletInfo');
const walletAddressEl = document.getElementById('walletAddress');
const walletBalanceEl = document.getElementById('walletBalance');
const userBalanceEl = document.getElementById('userBalance');
const contractAddressEl = document.getElementById('contractAddress');
const buyAmountInput = document.getElementById('buyAmount');
const sellAmountInput = document.getElementById('sellAmount');
const buyEstimateEl = document.getElementById('buyEstimate');
const sellEstimateEl = document.getElementById('sellEstimate');
const buyBtn = document.getElementById('buyBtn');
const sellBtn = document.getElementById('sellBtn');
const statusMessage = document.getElementById('statusMessage');
const orderBookEl = document.getElementById('orderbook')



document.addEventListener('DOMContentLoaded', async function () {
    SetupEventListener();
    await loadInitialOrders();
    await loadInitialChart();

    if(typeof CONTRACT_ADDRESS !== 'undefined' && 
        CONTRACT_ADDRESS != '0x0000000000000000000000000000000000000000'
    ){
        contractAddressEl.textContent = ShortenAddress(CONTRACT_ADDRESS);
        contractAddressEl.title = CONTRACT_ADDRESS;
    }else{
        console.log("lỗi rồi");
    }
});

async function loadInitialOrders() {
    try {
        const res = await fetch('/api/trade/orders');
        const orders = await res.json();

        orderBookEl.innerHTML = ''; 

        orders.forEach(o => {
            AddOrderToBook(
                o.type,
                o.amount,
                o.price,
                new Date(o.timestamp).toLocaleTimeString('vi-VN')
            );
        });
    } catch (err) {
        console.error('Load orders error:', err);
    }
}

async function loadInitialChart() {
    try {
        const res = await fetch('/api/trade/chart');
        const candles = await res.json();

        const ohlc = [];
        const volume = [];

        candles.forEach(c => {
            ohlc.push([
                c.time,
                c.open,
                c.high,
                c.low,
                c.close
            ]);

            volume.push([
                c.time,
                c.volume
            ]);
        });

        initChart(ohlc, volume);
    } catch (err) {
        console.error('Load chart error:', err);
    }
}


let chart;
let chartInitialized = false;
function initChart(ohlc, volume) {
    if (chartInitialized) return;
    chartInitialized = true;
    chart =  Highcharts.stockChart('priceChart', {
        rangeSelector: { selected: 1 },

        title: {
            text: 'XMLT / ETH'
        },

        yAxis: [{
            labels: { align: 'right', x: -3 },
            title: { text: 'Price' },
            height: '70%',
            lineWidth: 2,
            resize: { enabled: true }
        }, {
            labels: { align: 'right', x: -3 },
            title: { text: 'Volume' },
            top: '75%',
            height: '25%',
            offset: 0,
            lineWidth: 2
        }],
        series: [
        {
            name: 'XMLT',
            type: 'candlestick',
            data: ohlc
        },
        {
        type: 'column',
        name: 'Volume',
        data: volume,
        yAxis: 1
    }]
    });
}

function SetupEventListener(){
    connectWalletBtn.addEventListener('click', ConnectWallet)

    document.querySelectorAll('.tab-btn').forEach(btn =>{
        btn.addEventListener('click', function () {
            const tab = this.dataset.tab;
            SwitchTab(tab);
        })
    })

    buyAmountInput.addEventListener('input', function() {
        const ethAmount = parseFloat(this.value) || 0;
        const tokenAmount = ethAmount / tokenPrice;
        buyEstimateEl.textContent = tokenAmount.toLocaleString('en-US', {maximumFractionDigits: 2});
    });
    sellAmountInput.addEventListener('input', function() {
        const tokenAmount = parseFloat(this.value) || 0;
        const ethAmount = tokenAmount * tokenPrice;
        sellEstimateEl.textContent = ethAmount.toFixed(6);
    });

    buyBtn.addEventListener('click', BuyToken);
    sellBtn.addEventListener('click', SellToken);
}

async function BuyToken() {
    const ethAmount = parseFloat(buyAmountInput.value);

    if(!ethAmount || ethAmount <= 0){
        ShowStatus("vui lòng nhập số lượng ETH hợp lệ", 'error');
        return;
    }

    if (!contract || !signer || !userAddress) {
        ShowStatus("Ví hoặc contract chưa sẵn sàng", 'error');
        return;
    }

    try {
        ShowStatus("Đang xử lý giao dịch mua ...", 'info');

        buyBtn.disabled = true;

        const weiAmount =  ethers.parseEther(ethAmount.toString());

        const tx = await contract.buy({value: weiAmount});

        ShowStatus("Đang chờ xác nhận giao dịch", 'info');

        await tx.wait();

        await fetch('/api/trade', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                type: 'buy',
                price: tokenPrice,          
                amount: ethAmount,          
                timestamp: Date.now()
            })
        });
        console.log(`price ${tokenPrice} amount ${ethAmount}`);
        await updateWalletUI();

        //AddOrderToBook('buy', ethAmount / tokenPrice, tokenPrice);

        ShowStatus("Mua XMLT thành công", 'success');
        buyAmountInput.value = '';
        buyEstimateEl.textContent = '0';

        console.log("chua cho gi");
    } catch (error) {
        console.error('Buy tokens error : ', error);
        ShowStatus("Có lỗi khi mua Token!", 'error');
    }finally {
        buyBtn.disabled = false;
        console.log("chua cho gi2");

    }
    
}

async function SellToken() {
    const tokenAmount = parseFloat(sellAmountInput.value);

    if(!tokenAmount || tokenAmount <= 0){
        ShowStatus("vui lòng nhập số lượng XMLT hợp lệ", 'error');
        return;
    }

    if (!contract || !signer || !userAddress) {
        ShowStatus("Ví hoặc contract chưa sẵn sàng", 'error');
        return;
    }
    try {
        ShowStatus("Đang xử lý giao dịch bán ...", 'info');

        sellBtn.disabled = true;

        const weiAmount =  ethers.parseEther(tokenAmount.toString());

        const tx = await contract.sell(BigInt(Math.floor(tokenAmount)));

        ShowStatus("Đang chờ xác nhận giao dịch", 'info');

        await tx.wait();

        await fetch('/api/trade', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                type: 'sell',
                price: tokenPrice,          
                amount: tokenAmount * tokenPrice, 
                timestamp: Date.now()
            })
        });

        await updateWalletUI();

        //AddOrderToBook('sell', tokenAmount, tokenPrice);

        ShowStatus("Bán XMLT thành công", 'success');
        sellAmountInput.value = '';
        sellEstimateEl.textContent = '0';

    } catch (error) {
        console.error('bán tokens error : ', error);
        ShowStatus("Có lỗi khi bán Token!", 'error');
    }finally {
        sellBtn.disabled = false;
    }
}

function AddOrderToBook(type, amount, price, timeStr) {
    const orderHTML = `
        <div class="order-item ${type}">
            <span class="order-type">${type === 'buy' ? 'MUA' : 'BÁN'}</span>
            <span>${amount} XMLT</span>
            <span>${price}</span>
            <span>${timeStr}</span>
        </div>
    `;
    orderBookEl.insertAdjacentHTML('afterbegin', orderHTML);
}




function SwitchTab(tab){
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
    });

    document.getElementById('buyForm').classList.toggle('active', tab === 'buy');
    document.getElementById('sellForm').classList.toggle('active', tab === 'sell');
}

async function ConnectWallet() {
    try {
        if(typeof window.ethereum === 'undefined'){
            ShowStatus("MetaMask chưa được cài", 'error')
            return;
        }

        ShowStatus("đang kết nối ví ...", 'info');

        const accounts = await window.ethereum.request({
            method: 'eth_requestAccounts'
        });

        if(accounts.length === 0){
            ShowStatus("Không có tài khoảng nào được chọn", 'error');
            return;
        }
        provider = new ethers.BrowserProvider(window.ethereum);
        signer = await provider.getSigner();
        userAddress = await signer.getAddress();


        if(typeof CONTRACT_ADDRESS !== 'undefined' &&
            typeof  CONTRACT_ABI !== 'undefined' &&
            CONTRACT_ADDRESS !== '0x0000000000000000000000000000000000000000'
        ){
            contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
        }

        await updateWalletUI();

        buyBtn.disabled = false;
        sellBtn.disabled = false;


        ShowStatus("Kết nối ví thành công", 'success');


    } catch (error) {
        console.error('errror while connected wallet ', error);
        ShowStatus("Lỗi kết nối ví", 'error');
    }
    
}

async function updateWalletUI() {
    if(!userAddress || !provider) return;

    try {
        walletAddressEl.textContent = ShortenAddress(userAddress);


        const ethBalance = await provider.getBalance(userAddress);
        walletBalanceEl.textContent = Number(ethers.formatEther(ethBalance)).toFixed(4) + ' ETH';
        
        if(contract){
            try {
                const xmlt = await contract.xmltBalance(userAddress);
                userBalanceEl.textContent = xmlt.toString() + ' XMLT';
            } catch (e) {
                console.log('could not fetch token balance ', e);
                userBalanceEl.textContent = '0 XMLT';
            }
        }

        walletInfo.classList.remove('hidden');
        connectWalletBtn.innerHTML = '<span class="wallet-icon">✅️</span> Đã kết nối';

    } catch (error) {
        console.error("update ui error : ", error);
    }
}

function ShortenAddress(address){
    if(!address) return;
    return address.slice(0, 6) + '...' + address.slice(-4);
}

function ShowStatus(message, type){
    statusMessage.textContent = message;
    statusMessage.className = 'status-message ' + type;
    statusMessage.classList.remove('hidden');

    setTimeout(() =>{
        statusMessage.classList.add('hidden');
    }, 5000);
}

let connection = new signalR.HubConnectionBuilder()
    .withUrl("http://localhost:5034/tradeHub")
    .withAutomaticReconnect()
    .build();

connection.start()
    .then(() => console.log("SignalR connected"))
    .catch(err => console.error(err));

connection.on("OrderUpdated", order => {
    AddOrderToBook(
        order.type,
        order.amount,
        order.price,
        new Date(o.timestamp).toLocaleTimeString('vi-VN')
    );
});
connection.on("ChartUpdated", candle => {
    if (!chart || !chart.series || !chart.series[0]) {
        console.warn('Chart not ready, skip update');
        return;
    }

    chart.series[0].addPoint([
        candle.time,
        candle.open,
        candle.high,
        candle.low,
        candle.close
    ], false);

    chart.series[1].addPoint([
        candle.time,
        candle.volume
    ], true);
});
