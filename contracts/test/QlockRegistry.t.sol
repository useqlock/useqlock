// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test, Vm} from "forge-std/Test.sol";
import {QlockRegistry} from "../src/QlockRegistry.sol";

contract Dummy {
    function hello() external pure returns (uint256) {
        return 1;
    }
}

contract QlockRegistryTest is Test {
    QlockRegistry reg;
    address alice = address(0xA11CE);
    address bob = address(0xB0B);
    address mallory = address(0xBAD);
    address token;
    address token2;

    // Fixture addresses (scripts/slh-fixture.mjs).
    address constant FIX_SIGNER = 0x000000000000000000000000000000000000a11c;
    address constant FIX_TOKEN = 0x0000000000000000000000000000000000007070;
    address constant FIX_REGISTRY = 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f;

    function setUp() public {
        vm.chainId(4663);
        reg = new QlockRegistry();
        token = address(new Dummy());
        token2 = address(new Dummy());
    }

    // ------------------------------------------------------------ handles

    function test_normalize_lowercasesAndHashes() public view {
        (string memory lower, bytes32 h) = reg.normalize("Project_X9");
        assertEq(lower, "project_x9");
        assertEq(h, keccak256("project_x9"));
    }

    function test_normalize_refusesBadHandles() public {
        string[6] memory bad = ["", "has space", "with@at", "sixteen_chars_xx", unicode"é", "a-b"];
        for (uint256 i; i < bad.length; i++) {
            vm.expectRevert(QlockRegistry.BadHandle.selector);
            reg.normalize(bad[i]);
        }
        reg.normalize("fifteen_chars_x"); // exactly 15 is fine
    }

    function test_register_recordsAndEmits() public {
        vm.warp(1_800_000_000);
        vm.expectEmit(true, true, true, true);
        emit QlockRegistry.Registered(1, alice, keccak256("project"), "project", 123);
        vm.prank(alice);
        uint256 id = reg.register("PROJECT", 123);
        assertEq(id, 1);
        QlockRegistry.Registration memory r = reg.registration(1);
        assertEq(r.signer, alice);
        assertEq(r.handleHash, keccak256("project"));
        assertEq(r.registeredAt, 1_800_000_000);
        assertEq(r.proofPostId, 123);
        assertEq(r.retiredAt, 0);
        assertEq(reg.activeRegistrationOf(alice, keccak256("project")), 1);
        assertEq(reg.activeHandleCount(alice), 1);
        assertEq(reg.registrationCount(), 1);
    }

    function test_register_twiceForSameHandleReverts() public {
        vm.startPrank(alice);
        reg.register("project", 0);
        vm.expectRevert(abi.encodeWithSelector(QlockRegistry.AlreadyRegistered.selector, 1));
        reg.register("Project", 0);
        vm.stopPrank();
    }

    /// Spec test: the same handle from two registrants. Neither blocks the other; both are listed.
    function test_sameHandle_twoRegistrants_bothListed() public {
        vm.prank(mallory);
        reg.register("project", 999); // first claim, reserves nothing
        vm.prank(alice);
        reg.register("project", 1);
        assertEq(reg.handleRegistrationCount(keccak256("project")), 2);
        (QlockRegistry.Registration[] memory rows, uint256[] memory ids) = reg.handleRegistrations(keccak256("project"), 0, 10);
        assertEq(rows.length, 2);
        assertEq(rows[0].signer, mallory);
        assertEq(rows[1].signer, alice);
        assertEq(ids[0], 1);
        assertEq(ids[1], 2);
    }

    function test_setProofPost_onlyOwnerOfActiveRegistration() public {
        vm.prank(alice);
        uint256 id = reg.register("project", 0);
        vm.prank(mallory);
        vm.expectRevert(QlockRegistry.NotYourRegistration.selector);
        reg.setProofPost(id, 5);
        vm.prank(alice);
        reg.setProofPost(id, 5);
        assertEq(reg.registration(id).proofPostId, 5);
        vm.prank(alice);
        vm.expectRevert(QlockRegistry.NoSuchRegistration.selector);
        reg.setProofPost(0, 5);
        vm.prank(alice);
        vm.expectRevert(QlockRegistry.NoSuchRegistration.selector);
        reg.setProofPost(7, 5);
    }

    function test_retire_thenRegisterAgainIsANewId() public {
        vm.startPrank(alice);
        uint256 id = reg.register("project", 1);
        vm.warp(block.timestamp + 10 days);
        reg.retire(id);
        assertEq(reg.activeHandleCount(alice), 0);
        assertEq(reg.activeRegistrationOf(alice, keccak256("project")), 0);
        assertGt(reg.registration(id).retiredAt, 0);
        vm.expectRevert(QlockRegistry.Retired_.selector);
        reg.retire(id);
        vm.expectRevert(QlockRegistry.Retired_.selector);
        reg.setProofPost(id, 2);
        uint256 id2 = reg.register("project", 2);
        vm.stopPrank();
        assertEq(id2, 2);
        assertEq(reg.handleRegistrationCount(keccak256("project")), 2);
        assertEq(reg.signerRegistrationCount(alice), 2);
    }

    function test_retire_byOtherReverts() public {
        vm.prank(alice);
        uint256 id = reg.register("project", 1);
        vm.prank(mallory);
        vm.expectRevert(QlockRegistry.NotYourRegistration.selector);
        reg.retire(id);
    }

    // ------------------------------------------------------------ announcements

    /// Spec test: announce by an address that is not a registered signer.
    function test_announce_byNonSignerReverts() public {
        vm.prank(mallory);
        vm.expectRevert(QlockRegistry.NotRegistered.selector);
        reg.announce(token, bytes32(0), "");
    }

    function test_announce_eoaOrSelfReverts() public {
        vm.startPrank(alice);
        reg.register("project", 1);
        vm.expectRevert(QlockRegistry.NotAContract.selector);
        reg.announce(address(0xdead), bytes32(0), "");
        vm.expectRevert(QlockRegistry.NotAContract.selector);
        reg.announce(address(reg), bytes32(0), "");
        vm.stopPrank();
    }

    function test_announce_recordsAndLists() public {
        vm.startPrank(alice);
        reg.register("project", 1);
        vm.warp(1_800_000_100);
        reg.announce(token, keccak256("launch post"), "");
        vm.stopPrank();
        QlockRegistry.Announcement memory a = reg.announcement(alice, token);
        assertTrue(a.active);
        assertEq(a.version, 1);
        assertEq(a.announcedAt, 1_800_000_100);
        assertEq(a.noteHash, keccak256("launch post"));
        assertEq(a.slhSignatureHash, bytes32(0));
        assertEq(reg.announcementCount(), 1);
        assertEq(reg.activeAnnouncementCount(), 1);
        assertEq(reg.tokenSigners(token, 0, 10)[0], alice);
        assertEq(reg.signerTokens(alice, 0, 10)[0], token);
    }

    function test_announce_twiceWhileActiveReverts() public {
        vm.startPrank(alice);
        reg.register("project", 1);
        reg.announce(token, bytes32(0), "");
        vm.expectRevert(abi.encodeWithSelector(QlockRegistry.AlreadyAnnounced.selector, uint32(1)));
        reg.announce(token, bytes32(0), "");
        vm.stopPrank();
    }

    /// Spec test: revoke, then announce again.
    function test_revoke_thenAnnounceAgain_isVersionTwo() public {
        vm.startPrank(alice);
        reg.register("project", 1);
        reg.announce(token, bytes32(0), "");
        vm.expectEmit(true, true, false, true);
        emit QlockRegistry.Revoked(alice, token, 1);
        reg.revoke(token);
        assertFalse(reg.announcement(alice, token).active);
        assertEq(reg.activeAnnouncementCount(), 0);
        vm.expectRevert(QlockRegistry.NotAnnounced.selector);
        reg.revoke(token);
        reg.announce(token, keccak256("again"), "");
        vm.stopPrank();
        QlockRegistry.Announcement memory a = reg.announcement(alice, token);
        assertTrue(a.active);
        assertEq(a.version, 2);
        assertEq(reg.announcementCount(), 2);
        assertEq(reg.revocationCount(), 1);
        // listed once, not twice
        assertEq(reg.tokenSignerCount(token), 1);
        assertEq(reg.signerTokenCount(alice), 1);
    }

    function test_revoke_byOtherSignerCannotTouchAnnouncement() public {
        vm.prank(alice);
        reg.register("project", 1);
        vm.prank(alice);
        reg.announce(token, bytes32(0), "");
        vm.prank(mallory);
        reg.register("project", 2);
        vm.prank(mallory);
        vm.expectRevert(QlockRegistry.NotAnnounced.selector);
        reg.revoke(token);
        assertTrue(reg.announcement(alice, token).active);
    }

    function test_retire_keepsAnnouncements_revokeStillWorks_announceNeedsRegistration() public {
        vm.startPrank(alice);
        uint256 id = reg.register("project", 1);
        reg.announce(token, bytes32(0), "");
        reg.retire(id);
        assertTrue(reg.announcement(alice, token).active);
        vm.expectRevert(QlockRegistry.NotRegistered.selector);
        reg.announce(token2, bytes32(0), "");
        reg.revoke(token);
        vm.stopPrank();
        assertFalse(reg.announcement(alice, token).active);
    }

    function test_multipleHandles_announceNeedsOnlyOne() public {
        vm.startPrank(alice);
        uint256 a = reg.register("project", 1);
        reg.register("project_dev", 2);
        reg.retire(a);
        reg.announce(token, bytes32(0), "");
        vm.stopPrank();
        assertEq(reg.activeHandleCount(alice), 1);
    }

    // ------------------------------------------------------------ SLH-DSA

    function _fixture() internal view returns (bytes memory message, bytes32 pk, bytes memory sig) {
        string memory json = vm.readFile("test/fixtures/slh.json");
        message = vm.parseJsonBytes(json, ".message");
        pk = vm.parseJsonBytes32(json, ".publicKey");
        sig = vm.parseJsonBytes(json, ".signature");
    }

    /// The bytes the site signs equal the contract's own message (also pinned in src/lib/qlock/message.test.ts).
    function test_slhMessage_matchesFixtureBytes() public view {
        assertEq(address(reg), FIX_REGISTRY);
        (bytes memory message,,) = _fixture();
        assertEq(reg.slhMessage(FIX_SIGNER, FIX_TOKEN), message);
        assertEq(message.length, 103);
    }

    function test_announce_withFixtureSignature_storesHashAndKey_emitsFullBytes() public {
        (, bytes32 pk, bytes memory sig) = _fixture();
        assertEq(sig.length, 7856);
        vm.etch(FIX_TOKEN, address(token).code);
        vm.startPrank(FIX_SIGNER);
        reg.register("project", 1);
        reg.setSlhKey(pk);
        vm.recordLogs();
        reg.announce(FIX_TOKEN, bytes32(0), sig);
        vm.stopPrank();
        Vm.Log[] memory logs = vm.getRecordedLogs();
        assertEq(logs.length, 1);
        (uint32 version, bytes32 note, bytes32 sigHash, bytes memory emitted) = abi.decode(logs[0].data, (uint32, bytes32, bytes32, bytes));
        assertEq(version, 1);
        assertEq(note, bytes32(0));
        assertEq(sigHash, keccak256(sig));
        assertEq(keccak256(emitted), keccak256(sig));
        QlockRegistry.Announcement memory a = reg.announcement(FIX_SIGNER, FIX_TOKEN);
        assertEq(a.slhSignatureHash, keccak256(sig));
        assertEq(a.slhPublicKey, pk);
    }

    function test_announce_slhSignatureWrongLengthOrNoKeyReverts() public {
        vm.startPrank(alice);
        reg.register("project", 1);
        bytes memory sig = new bytes(7856);
        vm.expectRevert(QlockRegistry.NoSlhKey.selector);
        reg.announce(token, bytes32(0), sig);
        reg.setSlhKey(bytes32(uint256(1)));
        vm.expectRevert(abi.encodeWithSelector(QlockRegistry.BadSlhSignatureLength.selector, 7855));
        reg.announce(token, bytes32(0), new bytes(7855));
        vm.expectRevert(abi.encodeWithSelector(QlockRegistry.BadSlhSignatureLength.selector, 17088));
        reg.announce(token, bytes32(0), new bytes(17088));
        vm.stopPrank();
    }

    function test_slhKey_rotationKeepsOldAnnouncementKey() public {
        vm.startPrank(alice);
        reg.register("project", 1);
        reg.setSlhKey(bytes32(uint256(11)));
        reg.announce(token, bytes32(0), new bytes(7856));
        vm.expectRevert(QlockRegistry.SameKey.selector);
        reg.setSlhKey(bytes32(uint256(11)));
        reg.setSlhKey(bytes32(uint256(22)));
        reg.announce(token2, bytes32(0), new bytes(7856));
        reg.setSlhKey(bytes32(0));
        vm.stopPrank();
        assertEq(reg.announcement(alice, token).slhPublicKey, bytes32(uint256(11)));
        assertEq(reg.announcement(alice, token2).slhPublicKey, bytes32(uint256(22)));
        assertEq(reg.slhPublicKeyOf(alice), bytes32(0));
        assertEq(reg.slhKeySetAt(alice), 0);
    }

    // ------------------------------------------------------------ views

    function test_checkHandle_returnsEveryRegistrantWithTheirAnnouncement() public {
        vm.prank(mallory);
        reg.register("project", 9);
        vm.prank(mallory);
        reg.announce(token2, bytes32(0), "");
        vm.prank(alice);
        reg.register("Project", 1);
        vm.prank(alice);
        reg.announce(token, bytes32(0), "");
        (bytes32 h, uint256 total, QlockRegistry.HandleCheck[] memory rows) = reg.checkHandle("PROJECT", token, 0, 10);
        assertEq(h, keccak256("project"));
        assertEq(total, 2);
        assertEq(rows[0].registration.signer, mallory);
        assertFalse(rows[0].announcement.active);
        assertEq(rows[1].registration.signer, alice);
        assertTrue(rows[1].announcement.active);
        assertEq(rows[1].registrationId, 2);
    }

    function test_pages_clampAndRefuseLargeLimits() public {
        vm.prank(alice);
        reg.register("project", 1);
        (QlockRegistry.Registration[] memory rows,) = reg.handleRegistrations(keccak256("project"), 5, 10);
        assertEq(rows.length, 0);
        vm.expectRevert(QlockRegistry.PageTooLarge.selector);
        reg.handleRegistrations(keccak256("project"), 0, 101);
        vm.expectRevert(QlockRegistry.PageTooLarge.selector);
        reg.tokenSigners(token, 0, 1000);
        assertEq(reg.signerTokens(alice, 3, 2).length, 0);
        vm.expectRevert(QlockRegistry.NoSuchRegistration.selector);
        reg.registration(0);
    }

    function test_noValueAccepted() public {
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        (bool ok,) = address(reg).call{value: 1}("");
        assertFalse(ok);
        assertEq(address(reg).balance, 0);
    }

    // ------------------------------------------------------------ fuzz

    function testFuzz_normalize_matchesRule(bytes memory raw) public view {
        vm.assume(raw.length <= 20);
        bool valid = raw.length >= 1 && raw.length <= 15;
        bytes memory lower = new bytes(raw.length);
        for (uint256 i; i < raw.length; i++) {
            bytes1 c = raw[i];
            bool ok = (c >= 0x41 && c <= 0x5A) || (c >= 0x61 && c <= 0x7A) || (c >= 0x30 && c <= 0x39) || c == 0x5F;
            if (!ok) valid = false;
            lower[i] = (c >= 0x41 && c <= 0x5A) ? bytes1(uint8(c) + 32) : c;
        }
        try reg.normalize(string(raw)) returns (string memory l, bytes32 h) {
            assertTrue(valid);
            assertEq(bytes(l), lower);
            assertEq(h, keccak256(lower));
        } catch {
            assertFalse(valid);
        }
    }

    function testFuzz_onlySignerControlsOwnAnnouncement(address attacker, uint64 postId) public {
        vm.assume(attacker != alice && attacker != address(0));
        vm.prank(alice);
        reg.register("project", postId);
        vm.prank(alice);
        reg.announce(token, bytes32(0), "");
        vm.prank(attacker);
        vm.expectRevert(QlockRegistry.NotAnnounced.selector);
        reg.revoke(token);
        vm.prank(attacker);
        vm.expectRevert(QlockRegistry.NotYourRegistration.selector);
        reg.retire(1);
        assertTrue(reg.announcement(alice, token).active);
    }

    function testFuzz_announceRevokeCycles(uint8 cycles) public {
        cycles = uint8(bound(cycles, 1, 40));
        vm.startPrank(alice);
        reg.register("project", 1);
        for (uint256 i; i < cycles; i++) {
            reg.announce(token, bytes32(i), "");
            reg.revoke(token);
        }
        reg.announce(token, bytes32(0), "");
        vm.stopPrank();
        assertEq(reg.announcement(alice, token).version, uint32(cycles) + 1);
        assertEq(reg.announcementCount() - reg.revocationCount(), reg.activeAnnouncementCount());
        assertEq(reg.tokenSignerCount(token), 1);
    }

    function testFuzz_slhSignatureLength(uint16 len) public {
        vm.startPrank(alice);
        reg.register("project", 1);
        reg.setSlhKey(bytes32(uint256(1)));
        len = uint16(bound(len, 1, 20_000));
        if (len == 7856) {
            reg.announce(token, bytes32(0), new bytes(len));
            assertTrue(reg.announcement(alice, token).active);
        } else {
            vm.expectRevert(abi.encodeWithSelector(QlockRegistry.BadSlhSignatureLength.selector, uint256(len)));
            reg.announce(token, bytes32(0), new bytes(len));
        }
        vm.stopPrank();
    }
}
