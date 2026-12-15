using backend.Models;

namespace backend.Services;

public interface IGitHubService
{
    Task<GitHubUserInfo> GetUserInfoAsync(string username, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<RepositorySummary>> GetUserRepositoriesAsync(string username, CancellationToken cancellationToken = default);
    Task<LanguageStats> GetUserLanguageStatsAsync(string username, CancellationToken cancellationToken = default);
    Task<ActivitySummary> GetUserActivityAsync(string username, CancellationToken cancellationToken = default);

    /// <summary>Daily contributions for one calendar year, or for the last 12 months when year is null.</summary>
    Task<ContributionCalendar> GetUserContributionsAsync(string username, int? year = null, CancellationToken cancellationToken = default);
    Task<ApiRateLimit> GetRateLimitAsync(CancellationToken cancellationToken = default);
}
