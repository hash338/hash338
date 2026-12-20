import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN set: skipping the fetch. Sample data will be used.');
  process.exit(0);
}

const query = `query($login:String!){user(login:$login){
  followers{totalCount} pullRequests{totalCount} issues{totalCount}
  repositories(ownerAffiliations:OWNER,isFork:false,first:100,orderBy:{field:PUSHED_AT,direction:DESC}){
    totalCount
    nodes{name description stargazerCount primaryLanguage{name}
      languages(first:8,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}
  contributionsCollection{totalCommitContributions
    contributionCalendar{totalContributions weeks{contributionDays{date contributionCount weekday}}}}
}}`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
  body: JSON.stringify({ query, variables: { login: cfg.username } })
});
const json = await res.json();
if (!res.ok || json.errors || !json.data?.user) {
  console.error('GitHub API error:', JSON.stringify(json.errors || json).slice(0, 500));
  process.exit(1);
}

const u = json.data.user;
const langTotals = {};
const repos = {};
let stars = 0;
for (const r of u.repositories.nodes) {
  stars += r.stargazerCount;
  repos[r.name] = { description: r.description || '', language: r.primaryLanguage?.name || '', stars: r.stargazerCount };
  for (const e of r.languages.edges) langTotals[e.node.name] = (langTotals[e.node.name] || 0) + e.size;
}
const languages = Object.entries(langTotals).map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size);

const out = {
  fetchedAt: new Date().toISOString(),
  stats: {
    commits: u.contributionsCollection.totalCommitContributions,
    prs: u.pullRequests.totalCount,
    issues: u.issues.totalCount,
    stars,
    repos: u.repositories.totalCount,
    followers: u.followers.totalCount
  },
  calendar: u.contributionsCollection.contributionCalendar,
  languages,
  repos
};
fs.mkdirSync(path.join(dir, 'data'), { recursive: true });
fs.writeFileSync(path.join(dir, 'data', 'github.json'), JSON.stringify(out));
console.log('Saved profile/data/github.json');
