namespace backend.Services;

/// <summary>
/// The contribution calendar only exists in GitHub's GraphQL API, which Octokit's REST client can post to
/// but has no types for. Every field is aliased to a single word because Octokit's serializer expects
/// snake_case and would silently skip GraphQL's camelCase names.
/// </summary>
internal static class ContributionsQuery
{
    public const string Text =
        """
        query($login: String!, $from: DateTime, $to: DateTime) {
          user(login: $login) {
            contributions: contributionsCollection(from: $from, to: $to) {
              years: contributionYears
              calendar: contributionCalendar {
                total: totalContributions
                weeks { days: contributionDays { date count: contributionCount level: contributionLevel } }
              }
            }
          }
        }
        """;

    public sealed class Response
    {
        public Data? Data { get; set; }
        public List<Error>? Errors { get; set; }
    }

    public sealed class Error
    {
        public string? Type { get; set; }
        public string? Message { get; set; }
    }

    public sealed class Data
    {
        public User? User { get; set; }
    }

    public sealed class User
    {
        public Collection Contributions { get; set; } = new();
    }

    public sealed class Collection
    {
        public List<int> Years { get; set; } = [];
        public Calendar Calendar { get; set; } = new();
    }

    public sealed class Calendar
    {
        public int Total { get; set; }
        public List<Week> Weeks { get; set; } = [];
    }

    public sealed class Week
    {
        public List<Day> Days { get; set; } = [];
    }

    public sealed class Day
    {
        public string Date { get; set; } = string.Empty;
        public int Count { get; set; }
        public string Level { get; set; } = string.Empty;
    }
}
