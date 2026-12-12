// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {QlockRegistry} from "../src/QlockRegistry.sol";

contract InvToken {
    uint256 public x = 1;
}

/// Drives random register / retire / announce / revoke / key changes from a few actors and keeps a ghost copy of the state.
contract QlockHandler is Test {
    QlockRegistry public reg;
    address[] public actors;
    address[] public tokens;
    string[] internal handles;

    mapping(address => mapping(address => bool)) public ghostActive;
    mapping(address => uint256) public ghostHandles;
    uint256 public ghostActive_;
    uint256 public ghostAnnounces;
    uint256 public ghostRevokes;
    uint256 public ghostRegs;

    constructor(QlockRegistry r) {
        reg = r;
        for (uint256 i; i < 4; i++) actors.push(address(uint160(0xC0DE00 + i)));
        for (uint256 i; i < 3; i++) tokens.push(address(new InvToken()));
        handles.push("alpha");
        handles.push("Beta_1");
        handles.push("gamma");
    }

    function actorCount() external view returns (uint256) {
        return actors.length;
    }

    function tokenCount() external view returns (uint256) {
        return tokens.length;
    }

    function register(uint256 a, uint256 h, uint64 post) external {
        address who = actors[a % actors.length];
        string memory handle = handles[h % handles.length];
        (, bytes32 hh) = reg.normalize(handle);
        vm.prank(who);
        try reg.register(handle, post) {
            ghostHandles[who] += 1;
            ghostRegs += 1;
        } catch {
            assertGt(reg.activeRegistrationOf(who, hh), 0);
        }
    }

    function retire(uint256 a, uint256 h) external {
        address who = actors[a % actors.length];
        (, bytes32 hh) = reg.normalize(handles[h % handles.length]);
        uint256 id = reg.activeRegistrationOf(who, hh);
        if (id == 0) return;
        vm.prank(who);
        reg.retire(id);
        ghostHandles[who] -= 1;
    }

    function announce(uint256 a, uint256 t, bool withSig) external {
        address who = actors[a % actors.length];
        address tok = tokens[t % tokens.length];
        bytes memory sig = withSig ? new bytes(7856) : bytes("");
        vm.prank(who);
        try reg.announce(tok, bytes32(t), sig) {
            assertFalse(ghostActive[who][tok]);
            assertGt(ghostHandles[who], 0);
            ghostActive[who][tok] = true;
            ghostActive_ += 1;
            ghostAnnounces += 1;
        } catch {
            // refused: not registered, already active, or a signature without a key
        }
    }

    function revoke(uint256 a, uint256 t) external {
        address who = actors[a % actors.length];
        address tok = tokens[t % tokens.length];
        vm.prank(who);
        try reg.revoke(tok) {
            assertTrue(ghostActive[who][tok]);
            ghostActive[who][tok] = false;
            ghostActive_ -= 1;
            ghostRevokes += 1;
        } catch {
            assertFalse(ghostActive[who][tok]);
        }
    }

    function setKey(uint256 a, bytes32 k) external {
        address who = actors[a % actors.length];
        vm.prank(who);
        try reg.setSlhKey(k) {} catch {}
    }

    function actorAt(uint256 i) external view returns (address) {
        return actors[i];
    }

    function tokenAt(uint256 i) external view returns (address) {
        return tokens[i];
    }
}

contract QlockInvariantTest is Test {
    QlockRegistry reg;
    QlockHandler h;

    function setUp() public {
        reg = new QlockRegistry();
        h = new QlockHandler(reg);
        targetContract(address(h));
    }

    function invariant_countersMatchGhost() public view {
        assertEq(reg.activeAnnouncementCount(), h.ghostActive_());
        assertEq(reg.announcementCount(), h.ghostAnnounces());
        assertEq(reg.revocationCount(), h.ghostRevokes());
        assertEq(reg.registrationCount(), h.ghostRegs());
        assertEq(reg.announcementCount() - reg.revocationCount(), reg.activeAnnouncementCount());
    }

    function invariant_activeFlagsMatchGhost() public view {
        for (uint256 a; a < h.actorCount(); a++) {
            address who = h.actorAt(a);
            assertEq(reg.activeHandleCount(who), h.ghostHandles(who));
            for (uint256 t; t < h.tokenCount(); t++) {
                address tok = h.tokenAt(t);
                assertEq(reg.announcement(who, tok).active, h.ghostActive(who, tok));
            }
        }
    }

    function invariant_holdsNoEther() public view {
        assertEq(address(reg).balance, 0);
    }
}
