using Microsoft.AspNetCore.SignalR;

public class TradeHub : Hub
{
    public async Task BroadcastOrder(object order)
    {
        await Clients.All.SendAsync("OrderUpdated", order);
    }
    
    public async Task BroadcastChart(object candle)
    {
        await Clients.All.SendAsync("ChartUpdated", candle);
    }
}
