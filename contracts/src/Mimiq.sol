// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC5192} from "./interfaces/IERC5192.sol";
import {Base64} from "./lib/Base64.sol";

/// @title Mimiq
/// @notice Soulbound ERC-721 (ERC-5192 locked). One Mimiq per holder address. Only Bay mints and burns.
contract Mimiq is IERC5192 {
    string public constant name = "Mimiq";
    string public constant symbol = "MIMIQO";

    address public immutable deployer;
    address public bay;
    uint256 public minted;

    constructor() {
        deployer = msg.sender;
    }

    mapping(uint256 tokenId => address owner) private _owners;
    mapping(address owner => uint256 balance) private _balances;
    /// @notice Set on burn and never cleared. A burned id cannot be minted again.
    mapping(uint256 tokenId => bool) public dead;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event BaySet(address indexed bay);

    struct Traits {
        uint8 rings;
        uint8 tide;
        uint8 signal;
        uint16 bearing;
        uint8 glyph;
    }

    function setBay(address bay_) external {
        require(msg.sender == deployer, "deployer");
        require(bay == address(0), "bay set");
        require(bay_ != address(0), "zero");
        bay = bay_;
        emit BaySet(bay_);
    }

    function mint(address to) external returns (uint256 tokenId) {
        tokenId = uint256(uint160(to));
        _mint(to, tokenId);
    }

    /// @notice A later life. `life` starts at 1. The id is never the burned holder id.
    function mintLife(address to, uint256 life) external returns (uint256 tokenId) {
        require(life > 0 && life < 256, "life");
        tokenId = uint256(uint160(to)) | (life << 160);
        _mint(to, tokenId);
    }

    function _mint(address to, uint256 tokenId) internal {
        require(msg.sender == bay, "bay");
        require(to != address(0), "to");
        require(!dead[tokenId], "dead");
        require(_owners[tokenId] == address(0), "exists");
        require(_balances[to] == 0, "has echo");
        _owners[tokenId] = to;
        _balances[to] = 1;
        minted += 1;
        emit Transfer(address(0), to, tokenId);
        emit Locked(tokenId);
    }

    function burn(uint256 tokenId) external {
        require(msg.sender == bay, "bay");
        address owner = _owners[tokenId];
        require(owner != address(0), "missing");
        dead[tokenId] = true;
        _balances[owner] = 0;
        delete _owners[tokenId];
        emit Transfer(owner, address(0), tokenId);
    }

    function balanceOf(address owner) external view returns (uint256) {
        require(owner != address(0), "zero");
        return _balances[owner];
    }

    function ownerOf(uint256 tokenId) external view returns (address) {
        address owner = _owners[tokenId];
        require(owner != address(0), "missing");
        return owner;
    }

    /// @inheritdoc IERC5192
    function locked(uint256 tokenId) external view returns (bool) {
        require(_owners[tokenId] != address(0), "missing");
        return true;
    }

    function approve(address, uint256) external pure {
        revert("Soulbound");
    }

    function setApprovalForAll(address, bool) external pure {
        revert("Soulbound");
    }

    function getApproved(uint256 tokenId) external view returns (address) {
        require(_owners[tokenId] != address(0), "missing");
        return address(0);
    }

    function isApprovedForAll(address, address) external pure returns (bool) {
        return false;
    }

    function transferFrom(address, address, uint256) external pure {
        revert("Soulbound");
    }

    function safeTransferFrom(address, address, uint256) external pure {
        revert("Soulbound");
    }

    function safeTransferFrom(address, address, uint256, bytes calldata) external pure {
        revert("Soulbound");
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x01ffc9a7 // ERC-165
            || id == 0x80ac58cd // ERC-721
            || id == 0x5b5e139f // ERC-721 metadata
            || id == type(IERC5192).interfaceId;
    }

    function seedOf(uint256 tokenId) public pure returns (uint256) {
        return uint256(keccak256(abi.encodePacked("ECHOES.seed.v1", tokenId)));
    }

    function traitsOf(uint256 tokenId) public pure returns (Traits memory traits) {
        uint256 seed = seedOf(tokenId);
        traits.rings = uint8((seed % 5) + 2);
        traits.tide = uint8((seed >> 8) % 4);
        traits.signal = uint8((seed >> 16) % 4);
        traits.bearing = uint16((seed >> 24) % 360);
        traits.glyph = uint8((seed >> 40) % 16);
    }

    function svgOf(uint256 tokenId) public pure returns (string memory) {
        Traits memory traits = traitsOf(tokenId);
        string memory ink = _signalHex(traits.signal);
        return string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">',
            '<rect width="400" height="400" fill="#071210"/>',
            _rings(traits.rings, ink),
            '<circle cx="200" cy="200" r="7" fill="',
            ink,
            '"/>',
            '<text x="200" y="248" text-anchor="middle" font-family="ui-monospace,monospace" font-size="22" fill="',
            ink,
            '">',
            _glyph(traits.glyph),
            "</text>",
            '<text x="24" y="372" font-family="ui-monospace,monospace" font-size="14" letter-spacing="2" fill="#d5e6da">MIMQ ',
            _u(traits.bearing),
            "</text></svg>"
        );
    }

    function tokenURI(uint256 tokenId) external view returns (string memory) {
        require(_owners[tokenId] != address(0), "missing");
        return string.concat("data:application/json;base64,", Base64.encode(bytes(_json(tokenId))));
    }

    function _json(uint256 tokenId) internal pure returns (string memory) {
        Traits memory traits = traitsOf(tokenId);
        string memory json = string.concat(
            '{"name":"Mimiq ',
            _short(tokenId),
            '","description":"A soulbound Mimiq on Elysium. One per wallet, ever. It cannot be transferred. Its contract wallet copies the holder\'s trades.",',
            '"attributes":[{"trait_type":"Tide","value":"',
            _tide(traits.tide),
            '"},{"trait_type":"Signal","value":"',
            _signalName(traits.signal),
            '"},{"trait_type":"Rings","value":"',
            _u(traits.rings),
            '"},{"trait_type":"Bearing","value":"',
            _u(traits.bearing),
            '"},{"trait_type":"Glyph","value":"',
            _glyph(traits.glyph),
            '"}],"image":"data:image/svg+xml;base64,',
            _image(tokenId),
            '"}'
        );
        return json;
    }

    function _image(uint256 tokenId) internal pure returns (string memory) {
        return Base64.encode(bytes(svgOf(tokenId)));
    }

    function _rings(uint8 count, string memory ink) internal pure returns (string memory rings) {
        for (uint8 i = 0; i < count; i++) {
            rings = string.concat(
                rings,
                '<circle cx="200" cy="200" r="',
                _u(40 + uint256(i) * 26),
                '" fill="none" stroke="',
                ink,
                '" stroke-opacity="',
                i + 1 == count ? "1" : "0.35",
                '" stroke-width="2"/>'
            );
        }
    }

    function _signalHex(uint8 signal) internal pure returns (string memory) {
        if (signal == 0) return "#d6ff4a";
        if (signal == 1) return "#ffb020";
        if (signal == 2) return "#c9a6ff";
        return "#f4fff8";
    }

    function _signalName(uint8 signal) internal pure returns (string memory) {
        if (signal == 0) return "Lime";
        if (signal == 1) return "Amber";
        if (signal == 2) return "Violet";
        return "Foam";
    }

    function _tide(uint8 tide) internal pure returns (string memory) {
        if (tide == 0) return "Still";
        if (tide == 1) return "Pulling";
        if (tide == 2) return "Storm";
        return "Glass";
    }

    function _glyph(uint8 index) internal pure returns (string memory) {
        string[16] memory glyphs = [
            "ae",
            "io",
            "ou",
            "ea",
            "th",
            "sh",
            "ny",
            "ka",
            "ri",
            "om",
            "lu",
            "va",
            "se",
            "no",
            "qi",
            "yx"
        ];
        return glyphs[index];
    }

    function _short(uint256 tokenId) internal pure returns (string memory) {
        bytes memory hexChars = "0123456789abcdef";
        bytes20 raw = bytes20(uint160(tokenId));
        bytes memory out = new bytes(4);
        out[0] = hexChars[uint8(raw[0]) >> 4];
        out[1] = hexChars[uint8(raw[0]) & 0x0f];
        out[2] = hexChars[uint8(raw[1]) >> 4];
        out[3] = hexChars[uint8(raw[1]) & 0x0f];
        return string(out);
    }

    function _u(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + (value % 10)));
            value /= 10;
        }
        return string(buffer);
    }
}
