// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/**
 * @title QlockRegistry
 * @notice A public record of which contract addresses (CAs) a signer has announced as theirs, and which X handles each signer
 *         claims. It locks nothing: it holds no funds, no tokens and no liquidity, and it never says a token is good.
 *
 *         register(handle, proofPostId)  the caller (an ECDSA address) claims an X handle. Claiming is not owning: anyone may
 *                                        claim any handle, several signers may claim the same handle, and the first claim
 *                                        reserves nothing. Ownership of the X account is shown off-chain: the post with id
 *                                        proofPostId must be written by that handle and contain the signer address. That
 *                                        check happens outside the EVM (the site fetches the post on its server and links it).
 *         announce(token, note, slhSig)  a registered signer states "this CA is ours". The optional SLH-DSA (FIPS 205)
 *                                        signature over slhMessage(signer, token) is stored by hash and emitted in full; the
 *                                        EVM does not verify it, the visitor's browser does, against the signer's SLH-DSA
 *                                        public key recorded here.
 *         revoke(token)                  the signer withdraws an announcement. A later announce of the same CA is a new
 *                                        version; history stays in events.
 *
 *         No owner, no admin, no pause, no upgrade, no fee. Every function acts only on the caller's own records.
 */
contract QlockRegistry {
    // ------------------------------------------------------------------ constants

    /// @notice Domain tag of the bytes an optional SLH-DSA signature covers (see slhMessage).
    bytes11 public constant SLH_TAG = "QLOCK-CA-V1";
    /// @notice SLH-DSA-SHA2-128s signature size in bytes (FIPS 205, Table 2). Other lengths are refused.
    uint256 public constant SLH_SIGNATURE_BYTES = 7856;
    /// @notice X handles are 1 to 15 characters of A-Z, a-z, 0-9 and underscore.
    uint256 public constant MAX_HANDLE_BYTES = 15;
    /// @notice Largest page any list view returns.
    uint256 public constant MAX_PAGE = 100;

    // ------------------------------------------------------------------ storage

    struct Registration {
        address signer;
        bytes32 handleHash;
        uint64 registeredAt; // block.timestamp (block.number on this chain is the parent chain's block, so it is not stored)
        uint64 proofPostId; // 0 = no proof post named yet
        uint64 retiredAt; // 0 = active
    }

    struct Announcement {
        uint64 announcedAt; // block.timestamp; the chain's own block is in the Announced event's log
        uint32 version; // 1 for the first announce, +1 after each revoke + announce
        bool active;
        bytes32 noteHash;
        bytes32 slhSignatureHash; // keccak256 of the SLH-DSA signature, 0 when none was given
        bytes32 slhPublicKey; // the signer's SLH-DSA key at announce time, 0 when no signature
    }

    /// @dev Registration ids start at 1 so 0 means "none".
    Registration[] private _registrations;
    /// @notice signer => handleHash => id of the signer's current (active) registration for that handle, 0 when none.
    mapping(address => mapping(bytes32 => uint256)) public activeRegistrationOf;
    /// @notice Number of active registrations a signer holds. announce() needs at least one.
    mapping(address => uint256) public activeHandleCount;
    mapping(bytes32 => uint256[]) private _handleRegistrations;
    mapping(address => uint256[]) private _signerRegistrations;

    /// @notice SLH-DSA-SHA2-128s public key (32 bytes: PK.seed || PK.root) of a signer, 0 when none.
    mapping(address => bytes32) public slhPublicKeyOf;
    /// @notice When the signer's current SLH-DSA key was set (unix seconds), 0 when none.
    mapping(address => uint64) public slhKeySetAt;

    mapping(address => mapping(address => Announcement)) private _announcements;
    mapping(address => address[]) private _tokenSigners;
    mapping(address => address[]) private _signerTokens;

    uint256 public announcementCount; // every announce, including re-announces
    uint256 public revocationCount;
    uint256 public activeAnnouncementCount;

    // ------------------------------------------------------------------ events

    event Registered(uint256 indexed id, address indexed signer, bytes32 indexed handleHash, string handle, uint64 proofPostId);
    event ProofPostSet(uint256 indexed id, address indexed signer, bytes32 indexed handleHash, uint64 proofPostId);
    event Retired(uint256 indexed id, address indexed signer, bytes32 indexed handleHash);
    event SlhKeySet(address indexed signer, bytes32 publicKey, bytes32 previousKey);
    event Announced(address indexed signer, address indexed token, uint32 version, bytes32 noteHash, bytes32 slhSignatureHash, bytes slhSignature);
    event Revoked(address indexed signer, address indexed token, uint32 version);

    // ------------------------------------------------------------------ errors

    error BadHandle();
    error AlreadyRegistered(uint256 id);
    error NotRegistered();
    error NoSuchRegistration();
    error NotYourRegistration();
    error Retired_();
    error NotAContract();
    error AlreadyAnnounced(uint32 version);
    error NotAnnounced();
    error NoSlhKey();
    error BadSlhSignatureLength(uint256 length);
    error SameKey();
    error PageTooLarge();

    constructor() {
        // Slot 0 is a sentinel so that id 0 means "none".
        _registrations.push();
    }

    // ------------------------------------------------------------------ handles

    /**
     * @notice Lower-cases and checks an X handle (no leading "@"). Reverts with BadHandle when it is not 1-15 characters of
     *         A-Z, a-z, 0-9 or "_". The hash of the lower-case form is the handle's key everywhere.
     */
    function normalize(string calldata handle) public pure returns (string memory lower, bytes32 handleHash) {
        bytes calldata b = bytes(handle);
        uint256 n = b.length;
        if (n == 0 || n > MAX_HANDLE_BYTES) revert BadHandle();
        bytes memory out = new bytes(n);
        for (uint256 i; i < n; ++i) {
            bytes1 c = b[i];
            if (c >= 0x41 && c <= 0x5A) c = bytes1(uint8(c) + 32);
            else if (!((c >= 0x61 && c <= 0x7A) || (c >= 0x30 && c <= 0x39) || c == 0x5F)) revert BadHandle();
            out[i] = c;
        }
        return (string(out), keccak256(out));
    }

    /**
     * @notice Claims `handle` for the caller. Optionally names the X post that proves it (0 = later, via setProofPost).
     *         Several signers may claim the same handle; nobody is blocked by an earlier claim.
     */
    function register(string calldata handle, uint64 proofPostId) external returns (uint256 id) {
        (string memory lower, bytes32 h) = normalize(handle);
        uint256 current = activeRegistrationOf[msg.sender][h];
        if (current != 0) revert AlreadyRegistered(current);
        id = _registrations.length;
        _registrations.push(
            Registration({
                signer: msg.sender,
                handleHash: h,
                registeredAt: uint64(block.timestamp),
                proofPostId: proofPostId,
                retiredAt: 0
            })
        );
        activeRegistrationOf[msg.sender][h] = id;
        unchecked {
            activeHandleCount[msg.sender] += 1;
        }
        _handleRegistrations[h].push(id);
        _signerRegistrations[msg.sender].push(id);
        emit Registered(id, msg.sender, h, lower, proofPostId);
    }

    /// @notice Names (or replaces) the X post that proves the caller's active registration `id`.
    function setProofPost(uint256 id, uint64 proofPostId) external {
        Registration storage r = _own(id);
        r.proofPostId = proofPostId;
        emit ProofPostSet(id, msg.sender, r.handleHash, proofPostId);
    }

    /**
     * @notice Ends the caller's registration `id` (for example when the signing key may be exposed). Announcements already made
     *         stay on record; the site shows the registration as retired. The handle can be claimed again later as a new id.
     */
    function retire(uint256 id) external {
        Registration storage r = _own(id);
        r.retiredAt = uint64(block.timestamp);
        activeRegistrationOf[msg.sender][r.handleHash] = 0;
        unchecked {
            activeHandleCount[msg.sender] -= 1;
        }
        emit Retired(id, msg.sender, r.handleHash);
    }

    function _own(uint256 id) private view returns (Registration storage r) {
        if (id == 0 || id >= _registrations.length) revert NoSuchRegistration();
        r = _registrations[id];
        if (r.signer != msg.sender) revert NotYourRegistration();
        if (r.retiredAt != 0) revert Retired_();
    }

    // ------------------------------------------------------------------ optional SLH-DSA key

    /**
     * @notice Records the caller's SLH-DSA-SHA2-128s public key (32 bytes). Setting a new key does not touch earlier
     *         announcements: each keeps the key it was signed under. bytes32(0) removes the key.
     */
    function setSlhKey(bytes32 publicKey) external {
        bytes32 previous = slhPublicKeyOf[msg.sender];
        if (publicKey == previous) revert SameKey();
        slhPublicKeyOf[msg.sender] = publicKey;
        slhKeySetAt[msg.sender] = publicKey == bytes32(0) ? 0 : uint64(block.timestamp);
        emit SlhKeySet(msg.sender, publicKey, previous);
    }

    /**
     * @notice The exact bytes an optional SLH-DSA signature covers: "QLOCK-CA-V1" || chainId (32 bytes) || this registry (20)
     *         || signer (20) || token (20). Binding chain, registry and signer stops a signature being replayed elsewhere.
     */
    function slhMessage(address signer, address token) public view returns (bytes memory) {
        return abi.encodePacked(SLH_TAG, block.chainid, address(this), signer, token);
    }

    // ------------------------------------------------------------------ announcements

    /**
     * @notice States that `token` is a contract of the caller's project. Needs an active registration. `slhSignature` is
     *         empty, or exactly SLH_SIGNATURE_BYTES long and then needs an SLH-DSA key set; its validity is checked off-chain.
     */
    function announce(address token, bytes32 noteHash, bytes calldata slhSignature) external {
        if (activeHandleCount[msg.sender] == 0) revert NotRegistered();
        if (token.code.length == 0 || token == address(this)) revert NotAContract();
        Announcement storage a = _announcements[msg.sender][token];
        if (a.active) revert AlreadyAnnounced(a.version);

        bytes32 sigHash;
        bytes32 key;
        if (slhSignature.length != 0) {
            if (slhSignature.length != SLH_SIGNATURE_BYTES) revert BadSlhSignatureLength(slhSignature.length);
            key = slhPublicKeyOf[msg.sender];
            if (key == bytes32(0)) revert NoSlhKey();
            sigHash = keccak256(slhSignature);
        }

        if (a.version == 0) {
            _tokenSigners[token].push(msg.sender);
            _signerTokens[msg.sender].push(token);
        }
        uint32 version = a.version + 1;
        a.announcedAt = uint64(block.timestamp);
        a.version = version;
        a.active = true;
        a.noteHash = noteHash;
        a.slhSignatureHash = sigHash;
        a.slhPublicKey = key;
        unchecked {
            announcementCount += 1;
            activeAnnouncementCount += 1;
        }
        emit Announced(msg.sender, token, version, noteHash, sigHash, slhSignature);
    }

    /// @notice Withdraws the caller's active announcement of `token`. It does not need an active registration.
    function revoke(address token) external {
        Announcement storage a = _announcements[msg.sender][token];
        if (!a.active) revert NotAnnounced();
        a.active = false;
        unchecked {
            revocationCount += 1;
            activeAnnouncementCount -= 1;
        }
        emit Revoked(msg.sender, token, a.version);
    }

    // ------------------------------------------------------------------ views

    function registrationCount() external view returns (uint256) {
        return _registrations.length - 1;
    }

    function registration(uint256 id) external view returns (Registration memory) {
        if (id == 0 || id >= _registrations.length) revert NoSuchRegistration();
        return _registrations[id];
    }

    function announcement(address signer, address token) external view returns (Announcement memory) {
        return _announcements[signer][token];
    }

    function handleRegistrationCount(bytes32 handleHash) external view returns (uint256) {
        return _handleRegistrations[handleHash].length;
    }

    function signerRegistrationCount(address signer) external view returns (uint256) {
        return _signerRegistrations[signer].length;
    }

    function tokenSignerCount(address token) external view returns (uint256) {
        return _tokenSigners[token].length;
    }

    function signerTokenCount(address signer) external view returns (uint256) {
        return _signerTokens[signer].length;
    }

    /// @notice Registrations (active and retired) for a handle, oldest first.
    function handleRegistrations(bytes32 handleHash, uint256 offset, uint256 limit) external view returns (Registration[] memory out, uint256[] memory ids) {
        ids = _slice(_handleRegistrations[handleHash], offset, limit);
        out = _regs(ids);
    }

    /// @notice Registrations (active and retired) a signer has made, oldest first.
    function signerRegistrations(address signer, uint256 offset, uint256 limit) external view returns (Registration[] memory out, uint256[] memory ids) {
        ids = _slice(_signerRegistrations[signer], offset, limit);
        out = _regs(ids);
    }

    /// @notice Everyone who has ever announced `token` (also after a revoke), in first-announce order.
    function tokenSigners(address token, uint256 offset, uint256 limit) external view returns (address[] memory) {
        return _sliceAddr(_tokenSigners[token], offset, limit);
    }

    /// @notice Every token a signer has ever announced (also after a revoke), in first-announce order.
    function signerTokens(address signer, uint256 offset, uint256 limit) external view returns (address[] memory) {
        return _sliceAddr(_signerTokens[signer], offset, limit);
    }

    struct HandleCheck {
        uint256 registrationId;
        Registration registration;
        Announcement announcement; // of `token` by this registration's signer
    }

    /**
     * @notice One read for "did @handle sign this CA?": every registration of the handle in [offset, offset+limit) with the
     *         announcement of `token` by its signer. Whether a registration's X proof is valid is NOT known here.
     */
    function checkHandle(string calldata handle, address token, uint256 offset, uint256 limit) external view returns (bytes32 handleHash, uint256 total, HandleCheck[] memory rows) {
        (, handleHash) = normalize(handle);
        uint256[] storage all = _handleRegistrations[handleHash];
        total = all.length;
        uint256[] memory ids = _slice(all, offset, limit);
        rows = new HandleCheck[](ids.length);
        for (uint256 i; i < ids.length; ++i) {
            Registration storage r = _registrations[ids[i]];
            rows[i] = HandleCheck({registrationId: ids[i], registration: r, announcement: _announcements[r.signer][token]});
        }
    }

    function _regs(uint256[] memory ids) private view returns (Registration[] memory out) {
        out = new Registration[](ids.length);
        for (uint256 i; i < ids.length; ++i) out[i] = _registrations[ids[i]];
    }

    function _slice(uint256[] storage all, uint256 offset, uint256 limit) private view returns (uint256[] memory out) {
        if (limit > MAX_PAGE) revert PageTooLarge();
        uint256 n = all.length;
        if (offset >= n) return new uint256[](0);
        uint256 end = offset + limit > n ? n : offset + limit;
        out = new uint256[](end - offset);
        for (uint256 i = offset; i < end; ++i) out[i - offset] = all[i];
    }

    function _sliceAddr(address[] storage all, uint256 offset, uint256 limit) private view returns (address[] memory out) {
        if (limit > MAX_PAGE) revert PageTooLarge();
        uint256 n = all.length;
        if (offset >= n) return new address[](0);
        uint256 end = offset + limit > n ? n : offset + limit;
        out = new address[](end - offset);
        for (uint256 i = offset; i < end; ++i) out[i - offset] = all[i];
    }
}
