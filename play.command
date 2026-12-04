#!/bin/bash
# Double-click this file in Finder to start Seattle Dirt Life.
cd "$(dirname "$0")"
( sleep 1; open "http://localhost:8080" ) &
perl serve.pl 8080
