# Deployments

| Symptom | Technique | Verify |
|---|---|---|
| Slow image build | Order layers by change rate; cache layers; multi-stage; slim base | Rebuild time after a one-line change |
| Slow image pull on rollout | Smaller image; pre-pull or warm nodes; same base across services | Pull time per node |
| Rollout waits on health checks | Check cheap readiness, not a full self-test; tune interval and threshold to real start time | Time from start to ready; unhealthy instance still caught |
| Slow start after rollout | [startup](startup.md): lazy-load, warm in background | Ready time |
| Migrations block the deploy | Expand then contract; batch backfills; run long ones apart from the deploy | Deploy time; lock wait in the db |
| Serial rollout of independent services | Roll out in parallel; order only real dependencies | Wall time |
| Waiting on a fixed soak timer | Gate on a signal (error rate, health), not a clock | Time to promote; rollback still triggers |
| Config or secret fetched at each start | Cache or inject at deploy | Start time |
