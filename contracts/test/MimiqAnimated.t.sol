// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {MimiqAnimated} from "../src/MimiqAnimated.sol";

contract MimiqAnimatedTest is Test {
    function test_svgIsAnimatedAndDeterministic() public {
        MimiqAnimated art = new MimiqAnimated();
        string memory svg = art.animatedSvgOf(4);
        assertEq(keccak256(bytes(svg)), keccak256(bytes(art.animatedSvgOf(4))));
        assertTrue(_has(svg, "<animate"));
        assertTrue(_has(svg, "repeatCount"));
    }

    function _has(string memory haystack, string memory needle) internal pure returns (bool) {
        bytes memory h = bytes(haystack);
        bytes memory n = bytes(needle);
        if (n.length == 0 || h.length < n.length) return false;
        for (uint256 i = 0; i <= h.length - n.length; i++) {
            bool matchAll = true;
            for (uint256 j = 0; j < n.length; j++) {
                if (h[i + j] != n[j]) {
                    matchAll = false;
                    break;
                }
            }
            if (matchAll) return true;
        }
        return false;
    }
}
