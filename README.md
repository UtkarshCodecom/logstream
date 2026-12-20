# LogStream 50K

A virtualized log viewer in vanilla HTML, CSS and JavaScript: 50,000 logs plus 25 new ones per second, with at most 60 row elements.

**Live:** https://utkarshcodecom.github.io/logstream/

![LogStream](screenshot.png)

`generator.js` is my own fake log generator: I did not find the starter file linked in the task.

## Features
- Virtual scrolling with a hard cap of 60 `.log-row` nodes
- Live stream with Pause/Resume, and live stats
- Follows new logs until you scroll up, then shows Jump to Latest
- Level filters, keyword or regex search, highlighted matches, Next and Previous Match
- Keeps at most 200,000 logs in memory

## README questions

**1. How are `.log-row` elements updated on scroll, and why never above 60?**
`render()` reuses a pool of nodes. It computes `start` from `scrollTop / ROW`, then only changes each node's text and class and moves the container with `translateY`. `count` is `Math.min(MAX_NODES, ...)`, so zooming out cannot create more than 60. The viewport is also limited to 1100px high (50 rows), so those 60 nodes always cover it.

**2. How does it tell my scrolling from auto-scroll, and how does Next Match work with a filter?**
`lastTop` holds the `scrollTop` after the app's own last update. Auto-scroll only moves down, so a `scrollTop` smaller than `lastTop` means the user scrolled up, and `pinned` becomes false. This is checked in `onScroll()` and again in `render()` before auto-scrolling. Reaching the bottom pins it again. `matches` stores positions inside the filtered list, so `jump()` uses `position * ROW - (clientHeight - ROW) / 2`, which puts that row in the middle. Changing the filter rebuilds both lists.

## AI use
The code and this README were written with Claude (an AI assistant).
