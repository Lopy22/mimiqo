// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title MimiqAnimated
/// @notice Proposal only. Not part of the testnet deploy. A later upgrade can point tokenURI here.
///         The SVG uses SMIL so a wallet that keeps animation will show a breathing creature.
contract MimiqAnimated {
    function animatedSvgOf(uint256 tokenId) public pure returns (string memory) {
        string memory ink = _ink(tokenId % 4);
        return string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
            '<rect width="64" height="64" fill="#07060f"/>',
            '<ellipse cx="32" cy="30" rx="16" ry="18" fill="',
            ink,
            '"><animate attributeName="ry" values="17;19;17" dur="2.8s" repeatCount="indefinite"/></ellipse>',
            '<circle cx="26" cy="28" r="2" fill="#07060f"><animate attributeName="opacity" values="1;1;0;1" dur="3.4s" repeatCount="indefinite"/></circle>',
            '<circle cx="38" cy="28" r="2" fill="#07060f"><animate attributeName="opacity" values="1;1;0;1" dur="3.4s" repeatCount="indefinite"/></circle>',
            "</svg>"
        );
    }

    function _ink(uint256 index) internal pure returns (string memory) {
        if (index == 0) return "#e0a070";
        if (index == 1) return "#e8eef6";
        if (index == 2) return "#ffd56a";
        return "#d6ff4a";
    }
}
