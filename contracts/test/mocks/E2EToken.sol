// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice Minimal token for local end-to-end runs only (anvil). Two instances with the same symbol stand in for a project's
///         token and a look-alike. Never deployed to Robinhood Chain.
contract E2EToken {
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;

    constructor(string memory name_, string memory symbol_, uint256 supply) {
        name = name_;
        symbol = symbol_;
        totalSupply = supply;
        balanceOf[msg.sender] = supply;
    }
}
