public class TradeDto
{
    public string Type { get; set; } = ""; // buy | sell
    public decimal Price { get; set; }
    public decimal Amount { get; set; }
    public long Timestamp { get; set; } // ms
}
