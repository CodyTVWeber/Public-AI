#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/cc-lib.sh"
new_tmp

fx RateRepository.kt <<'FIX'
import org.springframework.cloud.openfeign.FeignClient

@FeignClient(name = "rates")
interface RateRepository {
    fun fetch(id: String): String
}
FIX
expect_rule "repository over a feign client" RateRepository.kt repository-naming
assert_eq "repository-naming is a warning" "warn" "$(severity_of RateRepository.kt repository-naming)"

fx RateClient.kt <<'FIX'
@FeignClient(name = "rates")
interface RateClient {
    fun fetch(id: String): String
}
FIX
expect_no_rule "client name is fine" RateClient.kt repository-naming

fx RateGateway.java <<'FIX'
class RateGateway {
    private final RestTemplate http;
    class RateRepository {
    }
}
FIX
expect_rule "java repository beside a rest template" RateGateway.java repository-naming

fx UserRepository.kt <<'FIX'
interface UserRepository : JpaRepository<User, Long> {
    fun findByEmail(email: String): User?
}
FIX
expect_no_rule "database repository" UserRepository.kt repository-naming

fx RateRepositoryTest.kt <<'FIX'
class RateRepositoryTest {
    val http = RestTemplate()
}
FIX
expect_no_rule "tests skipped" RateRepositoryTest.kt repository-naming

finish
