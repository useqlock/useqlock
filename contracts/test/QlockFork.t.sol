// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {QlockRegistry} from "../src/QlockRegistry.sol";

interface IERC20Meta {
    function symbol() external view returns (string memory);
}

/// Runs only with --fork-url pointing at Robinhood Chain (chain 4663): forge test --match-contract QlockForkTest --fork-url <rpc>
contract QlockForkTest is Test {
    /// Chainlink ETH / USD proxy on Robinhood Chain (read on chain 12 Dec 2026, referensi/REVIEW.txt): a real contract to announce.
    address constant ETH_USD_FEED = 0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9;
    /// USDG on Robinhood Chain (code and symbol read 12 Dec 2026, referensi/REVIEW.txt).
    address constant USDG = 0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168;

    function setUp() public {
        if (block.chainid != 4663) vm.skip(true);
    }

    /// Full Tahap 1 cycle on a fork of the live chain: register, SLH key, announce real contracts (with and without an
    /// SLH-DSA signature), revoke, announce again, and the one-read check.
    function test_fork_fullCycle() public {
        QlockRegistry reg = new QlockRegistry();
        address team = makeAddr("team");
        string memory json = vm.readFile("test/fixtures/slh.json");
        bytes32 pk = vm.parseJsonBytes32(json, ".publicKey");
        bytes memory sig = vm.parseJsonBytes(json, ".signature");

        vm.startPrank(team);
        reg.register("qlock_team", 1);
        reg.setSlhKey(pk);
        reg.announce(USDG, keccak256("fork"), "");
        reg.announce(ETH_USD_FEED, bytes32(0), sig);
        reg.revoke(USDG);
        reg.announce(USDG, bytes32(0), "");
        vm.stopPrank();

        (, uint256 total, QlockRegistry.HandleCheck[] memory rows) = reg.checkHandle("QLOCK_TEAM", USDG, 0, 10);
        assertEq(total, 1);
        assertTrue(rows[0].announcement.active);
        assertEq(rows[0].announcement.version, 2);
        assertEq(reg.announcement(team, ETH_USD_FEED).slhSignatureHash, keccak256(sig));
        assertEq(reg.activeAnnouncementCount(), 2);
    }

    function test_fork_realContractsHaveCode() public view {
        assertGt(ETH_USD_FEED.code.length, 0);
        assertGt(USDG.code.length, 0);
    }
}
