export const EDGE_ERROR_SQL = `
select
  coalesce(log_attributes['request.pathname'], '') as pathname,
  toString(toInt64OrZero(log_attributes['response.status_code'])) as status,
  count() as n,
  max(timestamp) as last_ts
from logs
where source = 'function_edge_logs'
  and toInt64OrZero(log_attributes['response.status_code']) >= 500
group by pathname, status
order by n desc
limit 50
`;

export const FUNCTION_WARN_SQL = `
select
  coalesce(log_attributes['level'], '') as level,
  substring(event_message, 1, 240) as message,
  count() as n,
  max(timestamp) as last_ts
from logs
where source = 'function_logs'
  and log_attributes['level'] in ('error', 'warning', 'warn')
group by level, message
order by n desc
limit 50
`;

export const POSTGRES_ERROR_SQL = `
select
  substring(event_message, 1, 160) as message,
  count() as n,
  max(timestamp) as last_ts
from logs
where source = 'postgres_logs'
  and positionCaseInsensitive(event_message, 'ERROR') > 0
group by message
order by n desc
limit 50
`;
