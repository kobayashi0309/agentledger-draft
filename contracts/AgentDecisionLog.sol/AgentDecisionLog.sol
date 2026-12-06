// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title AgentDecisionLog
/// @notice Append-only on-chain log where an autonomous agent records the
///         decisions it made, together with the evidence it used (the ENS
///         identity of the counterparty and the Uniswap V3 quote it saw).
///         Anyone can audit what the agent decided, when, and why.
contract AgentDecisionLog {
    struct Decision {
        address agent;
        string counterpartyEns;
        address counterparty;
        string action; // e.g. "APPROVE_SWAP" / "SKIP_SWAP"
        string pair; // e.g. "WETH/USDC"
        uint256 amountIn;
        uint256 quotedOut;
        uint256 timestamp;
    }

    Decision[] public decisions;

    event DecisionRecorded(
        uint256 indexed id,
        address indexed agent,
        string counterpartyEns,
        string action,
        uint256 quotedOut
    );

    function recordDecision(
        string calldata counterpartyEns,
        address counterparty,
        string calldata action,
        string calldata pair,
        uint256 amountIn,
        uint256 quotedOut
    ) external returns (uint256 id) {
        id = decisions.length;
        decisions.push(
            Decision({
                agent: msg.sender,
                counterpartyEns: counterpartyEns,
                counterparty: counterparty,
                action: action,
                pair: pair,
                amountIn: amountIn,
                quotedOut: quotedOut,
                timestamp: block.timestamp
            })
        );
        emit DecisionRecorded(id, msg.sender, counterpartyEns, action, quotedOut);
    }

    function count() external view returns (uint256) {
        return decisions.length;
    }

    function getDecision(uint256 id) external view returns (Decision memory) {
        require(id < decisions.length, "out of range");
        return decisions[id];
    }
}
