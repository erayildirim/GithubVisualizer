namespace backend.Services;

/// <summary>Raised for data GitHub only serves to authenticated callers when the server has no token.</summary>
public sealed class GitHubTokenRequiredException()
    : Exception("This data needs a GitHub token. Set GitHub__Token on the server.");
