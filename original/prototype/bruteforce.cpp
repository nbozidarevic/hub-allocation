#include <cstdlib>
#include <cstdio>
#include <iostream>
#include <cmath>
#include <ctime>
#include <utility>
#include <vector>
#include <stack>
#include <set>
#include <cfloat>

using namespace std;

struct pos {
	double x, y;
};

int n, p, k, bits;
double c, t, d;
pos cvorovi[100];
double w[100][100];
vector<int> hubs;

int* niz;
double resenje = DBL_MAX;
int* resenjeNiz;

double min(double a, double b) {
	return (a<b) ? a : b;
}

double dist(int i, int j) {
	if (i == j) return 0;

	return sqrt( (cvorovi[i].x-cvorovi[j].x)*(cvorovi[i].x-cvorovi[j].x)
					+ (cvorovi[i].y-cvorovi[j].y)*(cvorovi[i].y-cvorovi[j].y) );
}

void calc() {
	int ptrHubs = 0;
	int ptrNonhubs = 0;

	vector< vector<int> > conns;

	for (int i = 0; i < n; i++) {
		if (ptrHubs < p && niz[ptrHubs] == i) {
			vector<int> v;

			for (int j = 0; j < k; j++)
				v.push_back(i);

			conns.push_back(v);

			ptrHubs++;
		} else {
			vector<int> v;

			for (int j = p + ptrNonhubs*k; j < p + (ptrNonhubs+1)*k; j++) {
				v.push_back(niz[j]);
			}

			conns.push_back(v);

			ptrNonhubs++;
		}
	}

	double tmpCena = 0;

	for (int i = 0; i < n; i++) {
		for (int j = 0; j < n; j++) {
			double tmp = DBL_MAX;

			for (int ih = 0; ih < k; ih++)
				for (int jh = 0; jh < k; jh++) {
					tmp = min(tmp, w[i][j] * c * dist(i, conns[i][ih])
								 + w[i][j] * t * dist(conns[i][ih], conns[j][jh])
								 + w[i][j] * d * dist(conns[j][jh], j));
				}

			if (tmp != DBL_MAX) {
				tmpCena += tmp;
			}
		}
	}

	if (tmpCena < resenje) {
		resenje = tmpCena;

		for (int i = 0; i < bits; i++) {
			resenjeNiz[i] = niz[i];
		}
	}
}

void generateSol(int pos) {
	if (pos == bits) {
		//for (int i = 0; i < bits; i++)
		//	cout << niz[i] << " ";
		//cout << endl;

		calc();

		return;
	}

	if (pos < p) {
		int prev = (pos == 0) ? 0 : niz[pos-1] + 1;

		for (int i = prev; i < n; i++) {
			niz[pos] = i;
			generateSol(pos+1);
		}

		return;
	}

	if (pos == p) {
		hubs.clear();

		for (int i = 0; i < p; i++) {
			hubs.push_back(niz[i]);
		}
	}

	int prev = ((pos-p) % k == 0) ? -1 : niz[pos-1];

	for (int i = 0; i < p; i++) {
		if (hubs[i] <= prev) 
			continue;

		niz[pos] = hubs[i];
		generateSol(pos+1);
	}
}

int main() {
	cin >> n >> p >> k >> c >> t >> d;

	for (int i = 0; i < n; i++) {
		cin >> cvorovi[i].x >> cvorovi[i].y;
		cvorovi[i].x /= 1000.0;
		cvorovi[i].y /= 1000.0;
	}

	for (int i = 0; i < n; i++)
		for (int j = 0; j < n; j++)
			cin >> w[i][j];

	bits = p+(n-p)*k;

	niz = (int*)malloc(bits*sizeof(int));
	resenjeNiz = (int*)malloc(bits*sizeof(int));


	generateSol(0);

	printf("%.2lf\n", resenje);

	for (int i = 0; i < bits; i++) {
		cout << resenjeNiz[i] << " ";
	}

	cout << endl;

	free(resenjeNiz);
	free(niz);
}