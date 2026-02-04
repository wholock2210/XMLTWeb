using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using System.Text.Json;

[ApiController]
[Route("api/trade")]
public class TradeController : Controller
{
    private const string OrderFile = "orders.json";
    private const string ChartFile = "chart.json";

    private readonly IHubContext<TradeHub> _hub;

    public TradeController(IHubContext<TradeHub> hub)
    {
        _hub = hub;
    }



    [HttpPost]
    public async Task<IActionResult> PostTrade([FromBody] TradeDto trade)
    {
        var order = SaveOrder(trade);
        var candle = SaveChart(trade);

        await _hub.Clients.All.SendAsync("OrderUpdated", order);
        await _hub.Clients.All.SendAsync("ChartUpdated", candle);

        return Ok(new { success = true });
    }

    private OrderBookItem SaveOrder(TradeDto trade)
    {
        var orders = Read<List<OrderBookItem>>(OrderFile) ?? new();

        var order = new OrderBookItem
        {
            Type = trade.Type,
            Price = trade.Price,
            Amount = trade.Amount,
            Timestamp = trade.Timestamp
        };

        orders.Insert(0, order);

        if (orders.Count > 10)
            orders = orders.Take(10).ToList();

        Write(OrderFile, orders);

        return order;
    }

    private Candle SaveChart(TradeDto trade)
    {
        var candles = Read<List<Candle>>(ChartFile) ?? new();

        var minute = trade.Timestamp / 60000 * 60000;

        var basePrice = trade.Price;
        var impact = trade.Amount * 0.000001m;
        var dynamicPrice = trade.Type == "buy"
            ? basePrice + impact
            : basePrice - impact;

        var candle = candles.LastOrDefault(x => x.Time == minute);
        if (candle == null)
        {
            candle = new Candle
            {
                Time = minute,
                Open = dynamicPrice,
                High = dynamicPrice,
                Low = dynamicPrice,
                Close = dynamicPrice,
                Volume = trade.Amount
            };
            candles.Add(candle);
        }else
        {
            candle.High = Math.Max(candle.High, dynamicPrice);
            candle.Low  = Math.Min(candle.Low, dynamicPrice);
            candle.Close = dynamicPrice;
            candle.Volume += trade.Amount;
        }







        // var candles = Read<List<Candle>>(ChartFile) ?? new();

        // var minute = trade.Timestamp / 60000 * 60000;

        // var candle = candles.LastOrDefault(x => x.Time == minute);
        // if (candle == null)
        // {
        //     candle = new Candle
        //     {
        //         Time = minute,
        //         Open = trade.Price,
        //         High = trade.Price,
        //         Low = trade.Price,
        //         Close = trade.Price,
        //         Volume = trade.Amount
        //     };
        //     candles.Add(candle);
        // }
        // else
        // {
        //     candle.High = Math.Max(candle.High, trade.Price);
        //     candle.Low = Math.Min(candle.Low, trade.Price);
        //     candle.Close = trade.Price;
        //     candle.Volume += trade.Amount;
        // }

        // Write(ChartFile, candles);
        return candle;
    }

    private T? Read<T>(string path)
    {
        if (!System.IO.File.Exists(path)) return default;
        return JsonSerializer.Deserialize<T>(System.IO.File.ReadAllText(path));
    }

    private void Write(string path, object data)
    {
        var json = JsonSerializer.Serialize(data, new JsonSerializerOptions
        {
            WriteIndented = true
        });
        System.IO.File.WriteAllText(path, json);
    }
    [HttpGet("orders")]
    public IActionResult GetOrders()
    {
        var orders = Read<List<OrderBookItem>>(OrderFile) ?? new();
        return Ok(orders);
    }

    [HttpGet("chart")]
    public IActionResult GetChart()
    {
        var candles = Read<List<Candle>>(ChartFile) ?? new();
        return Ok(candles);
    }


}
