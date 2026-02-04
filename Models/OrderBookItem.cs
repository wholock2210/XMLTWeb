public class OrderBookItem
{
    public string Type { get; set; } = "";
    public decimal Price { get; set; }
    public decimal Amount { get; set; }
    public long Timestamp { get; set; }
}
