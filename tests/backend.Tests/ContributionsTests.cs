using System.Net;
using System.Text.Json;
using backend.Options;
using backend.Services;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using Octokit;
using Octokit.Internal;

namespace backend.Tests;

/// <summary>Runs Octokit's real request pipeline against a fake network, so the GraphQL mapping is covered too.</summary>
public class ContributionsTests
{
    private const string Calendar =
        """
        { "data": { "user": { "contributions": {
          "years": [2026, 2025],
          "calendar": { "total": 12, "weeks": [
            { "days": [
              { "date": "2026-11-03", "count": 0, "level": "NONE" },
              { "date": "2026-11-04", "count": 9, "level": "FOURTH_QUARTILE" } ] },
            { "days": [
              { "date": "2026-11-05", "count": 3, "level": "SECOND_QUARTILE" },
              { "date": "2026-11-06", "count": 0, "level": "NONE" } ] } ] } } } } }
        """;

    private readonly FakeNetwork _network = new();

    private GitHubService CreateService(string? token = "test-token")
    {
        var connection = new Connection(
            new ProductHeaderValue("tests"),
            GitHubClient.GitHubApiUrl,
            new InMemoryCredentialStore(Credentials.Anonymous),
            _network,
            new SimpleJsonSerializer());

        return new GitHubService(
            new GitHubClient(connection),
            new GitHubResponseCache(new MemoryCache(new MemoryCacheOptions { SizeLimit = 100 })),
            Microsoft.Extensions.Options.Options.Create(new GitHubOptions { Token = token }),
            new FixedTime(new DateTimeOffset(2026, 11, 5, 12, 0, 0, TimeSpan.Zero)),
            NullLogger<GitHubService>.Instance);
    }

    [Fact]
    public async Task Calendar_is_flattened_to_days_and_stops_at_today()
    {
        _network.Reply(Calendar);

        var calendar = await CreateService().GetUserContributionsAsync("octocat");

        Assert.Equal(12, calendar.TotalContributions);
        Assert.Equal(new[] { 2026, 2025 }, calendar.Years);
        Assert.Equal(
            new[] { new DateOnly(2026, 11, 3), new DateOnly(2026, 11, 4), new DateOnly(2026, 11, 5) },
            calendar.Days.Select(day => day.Date));
        Assert.Equal(new[] { 0, 9, 3 }, calendar.Days.Select(day => day.Count));
        Assert.Equal(new[] { 0, 4, 2 }, calendar.Days.Select(day => day.Level));
    }

    [Fact]
    public async Task A_year_is_requested_from_january_to_december()
    {
        _network.Reply(Calendar);

        await CreateService().GetUserContributionsAsync("octocat", 2024);

        var request = Assert.Single(_network.Requests);
        Assert.Equal("https://api.github.com/graphql", request.Url);
        var variables = JsonDocument.Parse(request.Body).RootElement.GetProperty("variables");
        Assert.Equal("octocat", variables.GetProperty("login").GetString());
        Assert.Equal("2024-01-01T00:00:00Z", variables.GetProperty("from").GetString());
        Assert.Equal("2024-12-31T23:59:59Z", variables.GetProperty("to").GetString());
    }

    [Fact]
    public async Task Each_period_is_cached_on_its_own()
    {
        _network.Reply(Calendar);
        var service = CreateService();

        await service.GetUserContributionsAsync("octocat");
        await service.GetUserContributionsAsync("OCTOCAT");
        await service.GetUserContributionsAsync("octocat", 2025);

        Assert.Equal(2, _network.Requests.Count);
    }

    [Fact]
    public async Task Organizations_and_unknown_users_are_not_found()
    {
        _network.Reply("""{ "data": { "user": null }, "errors": [{ "type": "NOT_FOUND", "message": "Could not resolve" }] }""");

        await Assert.ThrowsAsync<NotFoundException>(() => CreateService().GetUserContributionsAsync("vercel"));
    }

    [Fact]
    public async Task An_exhausted_graphql_quota_reports_when_it_resets()
    {
        _network.Reply("""{ "errors": [{ "type": "RATE_LIMITED", "message": "API rate limit exceeded" }] }""");

        var error = await Assert.ThrowsAsync<GitHubRateLimitException>(() => CreateService().GetUserContributionsAsync("octocat"));

        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1893456000), error.ResetsAt);
    }

    [Fact]
    public async Task Other_graphql_errors_are_upstream_errors()
    {
        _network.Reply("""{ "errors": [{ "message": "Something went wrong" }] }""");

        await Assert.ThrowsAsync<ApiException>(() => CreateService().GetUserContributionsAsync("octocat"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData(" ")]
    public async Task Without_a_token_github_is_never_asked(string? token)
    {
        await Assert.ThrowsAsync<GitHubTokenRequiredException>(() => CreateService(token).GetUserContributionsAsync("octocat"));

        Assert.Empty(_network.Requests);
    }

    private sealed class FixedTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class FakeNetwork : IHttpClient
    {
        private string _reply = string.Empty;

        public List<(string Url, string Body)> Requests { get; } = [];

        public void Reply(string json) => _reply = json;

        public Task<IResponse> Send(IRequest request, CancellationToken cancellationToken, Func<object, object>? preprocessResponseBody = null)
        {
            Requests.Add((new Uri(request.BaseAddress, request.Endpoint).ToString(), (string)request.Body));
            var headers = new Dictionary<string, string>
            {
                ["X-RateLimit-Limit"] = "5000",
                ["X-RateLimit-Remaining"] = "0",
                ["X-RateLimit-Reset"] = "1893456000",
            };
            return Task.FromResult<IResponse>(new FakeResponse(_reply, headers));
        }

        public void SetRequestTimeout(TimeSpan timeout)
        {
        }

        public void Dispose()
        {
        }
    }

    private sealed class FakeResponse(string body, Dictionary<string, string> headers) : IResponse
    {
        public object Body => body;
        public IReadOnlyDictionary<string, string> Headers => headers;
        public ApiInfo ApiInfo { get; } = new(
            new Dictionary<string, Uri>(), [], [], "etag", new RateLimit(headers));
        public HttpStatusCode StatusCode => HttpStatusCode.OK;
        public string ContentType => "application/json";
    }
}
